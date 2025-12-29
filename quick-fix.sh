#!/bin/bash

# Quick fix for DATABASE_URL not loading in Docker
# Run this if deploy.sh fails with "DATABASE_URL not set"

echo "🔧 Quick Fix: DATABASE_URL Loading Issue"
echo "========================================="

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Step 1: Check current state
echo -e "\n${YELLOW}📋 Checking current DATABASE_URL...${NC}"
if docker ps | grep -q sigura-app; then
  DB_URL=$(docker exec sigura-app env | grep DATABASE_URL || echo "NOT SET")
  if [ "$DB_URL" = "NOT SET" ]; then
    echo -e "${RED}✗ DATABASE_URL not set in container${NC}"
  else
    echo -e "${GREEN}✓ DATABASE_URL is set${NC}"
    echo "$DB_URL" | sed 's/:.*@/:***@/'
  fi
else
  echo -e "${YELLOW}⚠️  App container not running${NC}"
fi

# Step 2: Recreate containers
echo -e "\n${YELLOW}🔄 Recreating containers with environment loaded...${NC}"
docker-compose down
docker-compose up -d --force-recreate

# Step 3: Wait for database
echo -e "\n${YELLOW}⏳ Waiting for database to be ready...${NC}"
for i in {1..30}; do
  if docker exec sigura-db pg_isready -U sigura -d sigura_production &> /dev/null; then
    echo -e "${GREEN}✓ Database ready (${i}s)${NC}"
    break
  fi
  if [ $i -eq 30 ]; then
    echo -e "${RED}✗ Database timeout${NC}"
    exit 1
  fi
  sleep 1
done

# Step 4: Wait for app
echo -e "\n${YELLOW}⏳ Waiting for app container...${NC}"
sleep 5

# Step 5: Verify DATABASE_URL
echo -e "\n${YELLOW}✅ Verifying DATABASE_URL...${NC}"
DB_URL_CHECK=$(docker exec sigura-app env | grep DATABASE_URL || echo "")
if [ -z "$DB_URL_CHECK" ]; then
  echo -e "${RED}✗ DATABASE_URL still not set!${NC}"
  echo -e "\n${YELLOW}Troubleshooting steps:${NC}"
  echo "1. Check docker-compose.yml has DATABASE_URL in environment section"
  echo "2. Run: docker-compose config | grep DATABASE_URL"
  echo "3. Check .env file exists with DATABASE_URL"
  echo "4. Run full diagnostics: ./debug-db.sh"
  exit 1
else
  echo -e "${GREEN}✓ DATABASE_URL is now set${NC}"
  echo "$DB_URL_CHECK" | sed 's/:.*@/:***@/'
fi

# Step 6: Regenerate Prisma client
echo -e "\n${YELLOW}🔧 Regenerating Prisma client...${NC}"
if docker exec sigura-app ./node_modules/.bin/prisma generate > /dev/null 2>&1; then
  echo -e "${GREEN}✓ Prisma client generated${NC}"
else
  echo -e "${RED}✗ Prisma client generation failed${NC}"
  docker exec sigura-app ./node_modules/.bin/prisma generate
fi

# Step 7: Test connection
echo -e "\n${YELLOW}🧪 Testing database connection...${NC}"
if docker exec sigura-app ./node_modules/.bin/prisma db execute --stdin <<< "SELECT 1" &> /dev/null; then
  echo -e "${GREEN}✓ Database connection works!${NC}"
else
  echo -e "${RED}✗ Connection test failed${NC}"
  echo -e "\n${YELLOW}Running diagnostics:${NC}"
  docker exec sigura-app ./node_modules/.bin/prisma db execute --stdin <<< "SELECT 1"
  exit 1
fi

# Step 8: Test HTTP endpoint
echo -e "\n${YELLOW}🧪 Testing HTTP endpoint...${NC}"
sleep 2
if curl -s -f http://localhost:3000/api/auth/providers > /dev/null 2>&1; then
  echo -e "${GREEN}✓ HTTP endpoint responding${NC}"
else
  echo -e "${YELLOW}⚠️  HTTP endpoint not ready yet (may still be starting)${NC}"
fi

echo -e "\n${GREEN}========================================${NC}"
echo -e "${GREEN}✅ Fix completed!${NC}"
echo -e "${GREEN}========================================${NC}"
echo -e "\n📋 Check app logs: ${YELLOW}docker logs -f sigura-app${NC}"
echo -e "🌐 Open app: ${YELLOW}http://localhost:3000${NC}"
