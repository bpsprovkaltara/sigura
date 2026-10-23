#!/bin/sh
set -e

echo "🚀 Starting SIGURA initialization..."

# Wait for database and apply the release's additive migrations idempotently.
echo "⏳ Waiting for database and applying additive migration..."
max_attempts=30
attempt=0

# Use direct connection (bypass PgBouncer) for migrations
MIGRATION_URL="${DIRECT_DATABASE_URL:-$DATABASE_URL}"

while [ $attempt -lt $max_attempts ]; do
  if DATABASE_URL="$MIGRATION_URL" bun ./node_modules/prisma/build/index.js db execute \
    --schema=prisma/schema.prisma \
    --file=prisma/migrations/20260719000000_submission_idempotency_v1_retirement/migration.sql &&
    DATABASE_URL="$MIGRATION_URL" bun ./node_modules/prisma/build/index.js db execute \
      --schema=prisma/schema.prisma \
      --file=prisma/migrations/20260725000000_wilkerstat_master_registry/migration.sql; then
    echo "✅ Database is ready and migration is applied"
    break
  fi
  attempt=$((attempt + 1))
  echo "Database or migration is not ready - attempt $attempt/$max_attempts"
  sleep 2
done

if [ $attempt -eq $max_attempts ]; then
  echo "❌ Database connection timeout after $max_attempts attempts"
  exit 1
fi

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
