#!/bin/sh
set -e

echo "🚀 Starting SIGURA initialization..."

# Wait for database to be ready
echo "⏳ Waiting for database..."
max_attempts=30
attempt=0

# Use direct connection (bypass PgBouncer) for migrations
MIGRATION_URL="${DIRECT_DATABASE_URL:-$DATABASE_URL}"

while [ $attempt -lt $max_attempts ]; do
  if DATABASE_URL="$MIGRATION_URL" bunx prisma db push --skip-generate 2>/dev/null; then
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

# Run database migrations (using direct connection, bypass PgBouncer)
echo "📦 Running Prisma migrations..."
DATABASE_URL="$MIGRATION_URL" bunx prisma db push --skip-generate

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
