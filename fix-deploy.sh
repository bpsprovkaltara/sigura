#!/bin/bash

# Quick fix for database connection issue
# Run this after deploy.sh fails with "Database connection failed"

echo "🔧 Quick Fix for Database Connection"
echo "===================================="

# Wait for database to be ready
echo "⏳ Waiting for database to be ready..."
for i in {1..30}; do
  if docker exec sigura-db pg_isready -U sigura -d sigura_production &> /dev/null; then
    echo "✓ Database is ready (${i}s)"
    break
  fi
  if [ $i -eq 30 ]; then
    echo "✗ Database timeout after 30s"
    exit 1
  fi
  sleep 1
done

# Wait for app to be fully started
echo "⏳ Waiting for app to start..."
sleep 5

# Regenerate Prisma client
echo "🔧 Regenerating Prisma client in container..."
docker exec sigura-app ./node_modules/.bin/prisma generate

# Restart app to ensure everything is loaded
echo "🔄 Restarting app container..."
docker restart sigura-app

# Wait after restart
echo "⏳ Waiting for app to be ready..."
sleep 8

# Test connection
echo "🧪 Testing database connection..."
if docker exec sigura-app ./node_modules/.bin/prisma db execute --stdin <<< "SELECT 1" &> /dev/null; then
  echo "✅ Database connection OK!"
else
  echo "❌ Connection still failing. Run debug-db.sh for detailed diagnostics."
  exit 1
fi

# Test HTTP endpoint
echo "🧪 Testing HTTP endpoint..."
sleep 2
if curl -s -f http://localhost:3000/api/auth/providers > /dev/null 2>&1; then
  echo "✅ HTTP endpoint OK!"
else
  echo "⚠️  HTTP endpoint not responding"
fi

echo ""
echo "✅ Fix completed! Check app logs:"
echo "   docker logs -f sigura-app"
