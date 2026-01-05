#!/bin/sh
set -e

echo "🚀 Starting SIGURA initialization..."

# Wait for database to be ready
echo "⏳ Waiting for database..."
max_attempts=30
attempt=0

while [ $attempt -lt $max_attempts ]; do
  if bunx prisma db push --skip-generate 2>/dev/null; then
    echo "✅ Database is ready"
    break
  fi
  attempt=$((attempt + 1))
  echo "Database is unavailable - attempt $attempt/$max_attempts"
  sleep 2
done

if [ $attempt -eq $max_attempts ]; then
  echo "❌ Database connection timeout after $max_attempts attempts"
  exit 1
fi

# Run database migrations
echo "📦 Running Prisma migrations..."
bunx prisma db push --skip-generate

# Check if admin user exists
echo "👤 Checking for admin user..."
bun -e "
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkAdmin() {
  const admin = await prisma.user.findFirst({
    where: { role: 'ADMIN' }
  });

  if (!admin) {
    console.log('⚠️  No admin user found. Please run: npm run create:admin');
  } else {
    console.log('✅ Admin user exists:', admin.email);
  }
  await prisma.\$disconnect();
}

checkAdmin().catch(console.error);
"

# Seed BPS users from bps_username.txt
echo "👥 Seeding BPS users..."
bun -e "
const { PrismaClient } = require('@prisma/client');
const { hash } = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

async function seedBpsUsers() {
  try {
    const filePath = path.join(process.cwd(), 'bps_username.txt');
    
    if (!fs.existsSync(filePath)) {
      console.log('⚠️  bps_username.txt not found, skipping BPS users seeding');
      return;
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const usernames = content.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    
    // Count existing BPS users
    const existingCount = await prisma.user.count({
      where: { email: { endsWith: '@bps.go.id' } }
    });
    
    if (existingCount >= usernames.length) {
      console.log('✅ BPS users already seeded:', existingCount, 'users');
      return;
    }

    const hashedPassword = await hash('se2026', 10);
    let created = 0;

    for (const username of usernames) {
      const email = username + '@bps.go.id';
      const exists = await prisma.user.findUnique({ where: { email } });
      
      if (!exists) {
        await prisma.user.create({
          data: {
            email,
            password: hashedPassword,
            name: username.replace(/[._-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
            role: 'ENUMERATOR',
            isActive: true,
          },
        });
        created++;
      }
    }

    console.log('✅ BPS users seeded:', created, 'new users created');
  } catch (error) {
    console.error('⚠️  BPS users seeding failed:', error.message);
  } finally {
    await prisma.\$disconnect();
  }
}

seedBpsUsers();
"

# Check if SLS boundaries are imported
echo "🗺️  Checking SLS boundaries..."
bun -e "
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkSLS() {
  const count = await prisma.sLSBoundary.count();

  if (count === 0) {
    console.log('⚠️  No SLS boundaries found. Please run: npm run import:sls');
  } else {
    console.log('✅ SLS boundaries loaded:', count, 'records');
  }
  await prisma.\$disconnect();
}

checkSLS().catch(console.error);
"

echo "✅ Initialization complete"
echo "🌐 Starting Next.js server..."

# Start the application
exec "$@"
