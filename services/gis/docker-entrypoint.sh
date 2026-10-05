#!/bin/sh
set -e

MIGRATION_URL="${DIRECT_DATABASE_URL:-$DATABASE_URL}"
max_attempts=30
attempt=0

echo "Waiting for database and applying Wilkerstat migration..."
while [ "$attempt" -lt "$max_attempts" ]; do
  if DATABASE_URL="$MIGRATION_URL" ./node_modules/.bin/prisma db execute \
    --schema=/app/prisma/schema.prisma \
    --file=/app/prisma/migrations/20260723000000_atomic_wilkerstat_import/migration.sql; then
    exec "$@"
  fi

  attempt=$((attempt + 1))
  echo "Database or migration is not ready - attempt $attempt/$max_attempts"
  sleep 2
done

echo "Database connection timeout after $max_attempts attempts"
exit 1
