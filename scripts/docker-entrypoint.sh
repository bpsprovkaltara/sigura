#!/bin/sh
set -e

echo "🚀 Starting SIGURA deployment..."

# Wait for database to be ready
echo "⏳ Waiting for database..."
until npx prisma db push --skip-generate 2>/dev/null; do
  echo "Database is unavailable - sleeping"
  sleep 2
done

echo "✅ Database is ready"

# Run database migrations
echo "📦 Running Prisma migrations..."
npx prisma db push --skip-generate

# Check if admin user exists
echo "👤 Checking for admin user..."
node -e "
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

# Check if SLS boundaries are imported
echo "🗺️  Checking SLS boundaries..."
node -e "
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
