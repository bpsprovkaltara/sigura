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

# Seed BPS users using the standalone script
echo "👥 Seeding BPS users..."
if [ -f "./scripts/seed-bps-users.ts" ] && [ -f "./bps_username.txt" ]; then
  bun ./scripts/seed-bps-users.ts || echo "⚠️  BPS users seeding had issues, check logs"
else
  echo "⚠️  seed-bps-users.ts or bps_username.txt not found, skipping"
fi

echo "✅ Initialization complete"
echo "🌐 Starting Next.js server..."

# Start the application
exec "$@"
