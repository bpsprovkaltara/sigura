#!/bin/sh
set -e

echo "Waiting for database..."
max_attempts=30
attempt=0

while [ "$attempt" -lt "$max_attempts" ]; do
  if echo "SELECT 1" | /app/node_modules/.bin/prisma db execute --schema=/app/prisma/schema.prisma --stdin; then
    exec "$@"
  fi

  attempt=$((attempt + 1))
  echo "Database is not ready - attempt $attempt/$max_attempts"
  sleep 2
done

echo "Database connection timeout after $max_attempts attempts"
exit 1
