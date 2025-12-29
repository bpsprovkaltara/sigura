#!/bin/bash

echo "🔧 Fix Prisma Environment Variable"
echo "==================================="

# Check current DATABASE_URL in container
echo "📋 Current DATABASE_URL in container:"
docker exec sigura-app env | grep DATABASE_URL || echo "NOT SET!"

echo ""
echo "📋 Expected DATABASE_URL from docker-compose:"
docker-compose config | grep DATABASE_URL || echo "NOT FOUND!"

echo ""
echo "🔧 Solution 1: Restart with environment variables loaded"
docker-compose down
docker-compose up -d

echo ""
echo "⏳ Waiting for containers to start..."
sleep 8

echo ""
echo "✅ Verification:"
docker exec sigura-app env | grep DATABASE_URL

echo ""
echo "🧪 Test Prisma connection:"
docker exec sigura-app sh -c './node_modules/.bin/prisma db execute --stdin <<< "SELECT 1"' 2>&1

echo ""
echo "💡 If still failing, check docker-compose.yml environment section"
