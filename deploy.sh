#!/bin/bash

# SIGURA Deployment Script
# Usage: ./deploy.sh [--skip-backup] [--no-cache]

set -e  # Exit on error

echo "🚀 SIGURA Deployment Script"
echo "================================"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Parse arguments
SKIP_BACKUP=false
NO_CACHE=false
for arg in "$@"; do
  case $arg in
    --skip-backup)
      SKIP_BACKUP=true
      shift
      ;;
    --no-cache)
      NO_CACHE=true
      shift
      ;;
  esac
done

# Step 1: Pull latest changes
echo -e "\n${YELLOW}📥 Step 1: Pulling latest changes...${NC}"
git pull origin main

# Step 2: Backup database
BACKUP_FILE="backup_$(date +%Y%m%d_%H%M%S).sql"
if [ "$SKIP_BACKUP" = false ]; then
  echo -e "\n${YELLOW}💾 Step 2: Backing up database...${NC}"
  docker exec sigura-db pg_dump -U sigura sigura_production > "$BACKUP_FILE"
  echo -e "${GREEN}✓ Backup created: $BACKUP_FILE ($(du -h $BACKUP_FILE | cut -f1))${NC}"
else
  echo -e "\n${YELLOW}⚠️  Step 2: Skipping backup (--skip-backup flag)${NC}"
fi

# Step 3: Check for schema changes
echo -e "\n${YELLOW}🔍 Step 3: Checking for schema changes...${NC}"
SCHEMA_CHANGED=false

# Check if KBLICategory enum exists
if ! docker exec sigura-db psql -U sigura -d sigura_production -tAc "SELECT 1 FROM pg_type WHERE typname = 'KBLICategory'" | grep -q 1; then
  echo -e "${BLUE}→ KBLICategory enum not found, migration needed${NC}"
  SCHEMA_CHANGED=true
else
  echo -e "${GREEN}✓ KBLICategory enum exists${NC}"
fi

# Check Business.category column type
CURRENT_TYPE=$(docker exec sigura-db psql -U sigura -d sigura_production -tAc "SELECT udt_name FROM information_schema.columns WHERE table_name = 'Business' AND column_name = 'category'")
if [ "$CURRENT_TYPE" != "KBLICategory" ]; then
  echo -e "${BLUE}→ Business.category type is '$CURRENT_TYPE', needs migration to KBLICategory${NC}"
  SCHEMA_CHANGED=true
else
  echo -e "${GREEN}✓ Business.category type is correct${NC}"
fi

# Step 4: Run migration if needed
if [ "$SCHEMA_CHANGED" = true ]; then
  echo -e "\n${YELLOW}🔄 Step 4: Running database migration...${NC}"
  
  # Check if migration file exists
  if [ ! -f "prisma/migrations/migrate_to_kbli_category.sql" ]; then
    echo -e "${RED}✗ Migration file not found: prisma/migrations/migrate_to_kbli_category.sql${NC}"
    exit 1
  fi
  
  # Copy migration file to container
  docker cp prisma/migrations/migrate_to_kbli_category.sql sigura-db:/tmp/
  
  # Run migration
  echo -e "${BLUE}→ Executing migration SQL...${NC}"
  docker exec sigura-db psql -U sigura -d sigura_production -f /tmp/migrate_to_kbli_category.sql
  
  # Verify migration
  if docker exec sigura-db psql -U sigura -d sigura_production -tAc "SELECT 1 FROM pg_type WHERE typname = 'KBLICategory'" | grep -q 1; then
    echo -e "${GREEN}✓ Migration completed successfully${NC}"
  else
    echo -e "${RED}✗ Migration failed${NC}"
    exit 1
  fi
else
  echo -e "\n${GREEN}✓ Step 4: No schema changes detected, skipping migration${NC}"
fi

# Step 5: Stop containers
echo -e "\n${YELLOW}🛑 Step 5: Stopping containers...${NC}"
docker-compose down

# Step 6: Build new image
echo -e "\n${YELLOW}🔨 Step 6: Building new image...${NC}"
export DOCKER_BUILDKIT=1
if [ "$NO_CACHE" = true ]; then
  echo -e "${BLUE}→ Building with --no-cache${NC}"
  docker-compose build --no-cache app
else
  echo -e "${BLUE}→ Building with cache${NC}"
  docker-compose build app
fi

# Step 7: Start services
echo -e "\n${YELLOW}▶️  Step 7: Starting services...${NC}"
docker-compose up -d

# Step 8: Wait for database to be ready
echo -e "\n${YELLOW}⏳ Step 8: Waiting for database to be ready...${NC}"
for i in {1..30}; do
  if docker exec sigura-db pg_isready -U sigura -d sigura_production &> /dev/null; then
    echo -e "${GREEN}✓ Database ready (${i}s)${NC}"
    break
  fi
  if [ $i -eq 30 ]; then
    echo -e "${RED}✗ Database timeout after 30s${NC}"
    docker logs sigura-db --tail=20
    exit 1
  fi
  sleep 1
done

# Wait for app container
echo -e "\n${YELLOW}⏳ Waiting for app container to start...${NC}"
for i in {1..15}; do
  if docker ps | grep -q sigura-app; then
    echo -e "${GREEN}✓ App container started (${i}s)${NC}"
    break
  fi
  if [ $i -eq 15 ]; then
    echo -e "${RED}✗ App container failed to start${NC}"
    docker logs sigura-app --tail=30
    exit 1
  fi
  sleep 1
done

# Additional wait for app initialization
sleep 3

# Step 9: Verify environment variables
echo -e "\n${YELLOW}🔐 Step 9: Verifying environment variables...${NC}"
DB_URL_CHECK=$(docker exec sigura-app env | grep DATABASE_URL || echo "")
if [ -z "$DB_URL_CHECK" ]; then
  echo -e "${YELLOW}⚠️  DATABASE_URL not loaded, recreating containers...${NC}"
  docker-compose down
  docker-compose up -d --force-recreate

  # Wait for database again
  echo -e "${BLUE}→ Waiting for database after recreation...${NC}"
  for i in {1..30}; do
    if docker exec sigura-db pg_isready -U sigura -d sigura_production &> /dev/null; then
      echo -e "${GREEN}✓ Database ready (${i}s)${NC}"
      break
    fi
    sleep 1
  done

  # Wait for app again
  sleep 5

  # Verify DATABASE_URL again
  DB_URL_CHECK=$(docker exec sigura-app env | grep DATABASE_URL || echo "")
  if [ -z "$DB_URL_CHECK" ]; then
    echo -e "${RED}✗ DATABASE_URL still not set after recreation${NC}"
    echo -e "${YELLOW}→ Please check docker-compose.yml environment section${NC}"
    exit 1
  fi
fi
echo -e "${GREEN}✓ DATABASE_URL is set${NC}"

# Step 10: Regenerate Prisma Client in container
echo -e "\n${YELLOW}🔧 Step 10: Regenerating Prisma client in container...${NC}"
if docker exec sigura-app ./node_modules/.bin/prisma generate > /dev/null 2>&1; then
  echo -e "${GREEN}✓ Prisma client generated${NC}"
else
  echo -e "${RED}✗ Failed to generate Prisma client${NC}"
  docker exec sigura-app ./node_modules/.bin/prisma generate
  exit 1
fi

# Step 11: Verify deployment
echo -e "\n${YELLOW}✅ Step 11: Verifying deployment...${NC}"

# Check if app is running
if docker ps | grep -q sigura-app; then
  echo -e "${GREEN}✓ App container is running${NC}"
else
  echo -e "${RED}✗ App container is not running${NC}"
  docker logs sigura-app --tail=50
  exit 1
fi

# Check if database is accessible (with retry)
echo -e "${BLUE}→ Testing database connection...${NC}"
DB_CONNECTION_OK=false
for i in {1..3}; do
  if docker exec sigura-app ./node_modules/.bin/prisma db execute --stdin <<< "SELECT 1" &> /dev/null; then
    echo -e "${GREEN}✓ Database connection OK (attempt $i)${NC}"
    DB_CONNECTION_OK=true
    break
  else
    if [ $i -lt 3 ]; then
      echo -e "${YELLOW}⚠️  Connection failed, retrying in 3s... (attempt $i/3)${NC}"
      sleep 3
    fi
  fi
done

if [ "$DB_CONNECTION_OK" = false ]; then
  echo -e "${RED}✗ Database connection failed after 3 attempts${NC}"
  echo -e "${YELLOW}→ Running diagnostics...${NC}"
  docker exec sigura-app env | grep DATABASE_URL
  docker exec sigura-app ./node_modules/.bin/prisma db execute --stdin <<< "SELECT 1"
  exit 1
fi

# Verify KBLICategory enum in app
ENUM_COUNT=$(docker exec sigura-db psql -U sigura -d sigura_production -tAc "SELECT count(*) FROM pg_enum WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'KBLICategory')")
if [ "$ENUM_COUNT" -eq "21" ]; then
  echo -e "${GREEN}✓ KBLICategory enum has all 21 values (A-U)${NC}"
else
  echo -e "${YELLOW}⚠️  KBLICategory has $ENUM_COUNT values (expected 21)${NC}"
fi

# Check HTTP endpoint
sleep 3
if curl -s -f http://localhost:3000/api/auth/providers > /dev/null 2>&1; then
  echo -e "${GREEN}✓ HTTP endpoint OK${NC}"
else
  echo -e "${RED}✗ HTTP endpoint not responding${NC}"
  exit 1
fi

# Step 12: Seed BPS users
echo -e "\n${YELLOW}👥 Step 12: Seeding BPS users...${NC}"
if docker exec sigura-app bun ./scripts/seed-bps-users.ts 2>&1; then
  echo -e "${GREEN}✓ BPS users seeding completed${NC}"
else
  echo -e "${YELLOW}⚠️  BPS users seeding skipped or had issues${NC}"
fi

# Check for startup errors
ERROR_COUNT=$(docker logs sigura-app --since 1m 2>&1 | grep -i error | grep -v "prisma:error" | wc -l)
if [ "$ERROR_COUNT" -gt "0" ]; then
  echo -e "${YELLOW}⚠️  Found $ERROR_COUNT errors in logs${NC}"
else
  echo -e "${GREEN}✓ No errors in recent logs${NC}"
fi

# Show logs
echo -e "\n${YELLOW}📋 Recent logs:${NC}"
docker logs sigura-app --tail=20

# Show container stats
echo -e "\n${YELLOW}📊 Container stats:${NC}"
docker stats sigura-app --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}"

echo -e "\n${GREEN}================================${NC}"
echo -e "${GREEN}✅ Deployment completed successfully!${NC}"
echo -e "${GREEN}================================${NC}"
echo -e "\n📍 Application URL: ${YELLOW}http://localhost:3000${NC}"
echo -e "📋 View logs: ${YELLOW}docker logs -f sigura-app${NC}"
echo -e "💾 Backup file: ${YELLOW}$BACKUP_FILE${NC}"
echo -e "🔄 Rollback: ${YELLOW}docker-compose down && docker exec -i sigura-db psql -U sigura -d sigura_production < $BACKUP_FILE${NC}"
