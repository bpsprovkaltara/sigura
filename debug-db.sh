#!/bin/bash

# Debug Database Connection Issues
# Run this on production server when database connection fails

echo "🔍 SIGURA Database Connection Debugger"
echo "========================================"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Step 1: Check containers
echo -e "\n${YELLOW}📦 Step 1: Docker Containers Status${NC}"
echo "-----------------------------------"
docker ps -a --filter "name=sigura" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"

# Check if containers are running
if ! docker ps | grep -q sigura-db; then
    echo -e "${RED}✗ Database container is not running!${NC}"
    echo -e "${YELLOW}→ Starting database...${NC}"
    docker-compose up -d db
    sleep 5
fi

if ! docker ps | grep -q sigura-app; then
    echo -e "${RED}✗ App container is not running!${NC}"
    exit 1
fi

# Step 2: Database health
echo -e "\n${YELLOW}🏥 Step 2: Database Health Check${NC}"
echo "-----------------------------------"
if docker exec sigura-db pg_isready -U sigura -d sigura_production 2>&1 | grep -q "accepting connections"; then
    echo -e "${GREEN}✓ Database is accepting connections${NC}"
else
    echo -e "${RED}✗ Database is not ready${NC}"
    echo -e "${YELLOW}Database logs:${NC}"
    docker logs sigura-db --tail=20
    exit 1
fi

# Step 3: Check environment variable
echo -e "\n${YELLOW}🔐 Step 3: Environment Variables${NC}"
echo "-----------------------------------"
DB_URL=$(docker exec sigura-app env | grep DATABASE_URL || echo "NOT SET")
if [ "$DB_URL" = "NOT SET" ]; then
    echo -e "${RED}✗ DATABASE_URL not set in container${NC}"
    echo -e "${YELLOW}→ Check docker-compose.yml environment section${NC}"
    exit 1
else
    echo -e "${GREEN}✓ DATABASE_URL is set${NC}"
    # Mask password for security
    echo "$DB_URL" | sed 's/:.*@/:***@/'
fi

# Step 4: Network connectivity
echo -e "\n${YELLOW}🌐 Step 4: Network Connectivity${NC}"
echo "-----------------------------------"
if docker exec sigura-app ping -c 2 db > /dev/null 2>&1; then
    echo -e "${GREEN}✓ App can reach database host 'db'${NC}"
else
    echo -e "${RED}✗ App cannot reach database host${NC}"
    echo -e "${YELLOW}→ Check docker network:${NC}"
    docker network inspect sigura-network | grep -A 5 sigura
fi

# Step 5: Database connection test
echo -e "\n${YELLOW}🔌 Step 5: Direct Database Connection Test${NC}"
echo "-----------------------------------"
if docker exec sigura-db psql -U sigura -d sigura_production -c "SELECT 1" > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Direct psql connection works${NC}"
else
    echo -e "${RED}✗ Direct psql connection failed${NC}"
    echo -e "${YELLOW}→ Database might not be initialized${NC}"
fi

# Step 6: Prisma Client check
echo -e "\n${YELLOW}📦 Step 6: Prisma Client Status${NC}"
echo "-----------------------------------"
if docker exec sigura-app test -d node_modules/.prisma/client; then
    echo -e "${GREEN}✓ Prisma client directory exists${NC}"
    # Check files
    FILE_COUNT=$(docker exec sigura-app find node_modules/.prisma/client -type f 2>/dev/null | wc -l)
    echo -e "${BLUE}→ Prisma client files: $FILE_COUNT${NC}"

    if [ "$FILE_COUNT" -lt 5 ]; then
        echo -e "${YELLOW}⚠️  Prisma client might be incomplete${NC}"
        echo -e "${YELLOW}→ Regenerating Prisma client...${NC}"
        docker exec sigura-app ./node_modules/.bin/prisma generate
    fi
else
    echo -e "${RED}✗ Prisma client not found${NC}"
    echo -e "${YELLOW}→ Generating Prisma client...${NC}"
    docker exec sigura-app ./node_modules/.bin/prisma generate
fi

# Step 7: Test Prisma connection
echo -e "\n${YELLOW}🧪 Step 7: Prisma Connection Test${NC}"
echo "-----------------------------------"
PRISMA_TEST=$(docker exec sigura-app ./node_modules/.bin/prisma db execute --stdin <<< "SELECT version();" 2>&1)
if echo "$PRISMA_TEST" | grep -q "PostgreSQL"; then
    echo -e "${GREEN}✓ Prisma can connect to database${NC}"
    echo "$PRISMA_TEST" | head -1
else
    echo -e "${RED}✗ Prisma connection failed${NC}"
    echo "$PRISMA_TEST"
fi

# Step 8: Check KBLICategory enum
echo -e "\n${YELLOW}📊 Step 8: Database Schema Check${NC}"
echo "-----------------------------------"
ENUM_CHECK=$(docker exec sigura-db psql -U sigura -d sigura_production -tAc "SELECT 1 FROM pg_type WHERE typname = 'KBLICategory'" 2>&1)
if [ "$ENUM_CHECK" = "1" ]; then
    echo -e "${GREEN}✓ KBLICategory enum exists${NC}"
    ENUM_COUNT=$(docker exec sigura-db psql -U sigura -d sigura_production -tAc "SELECT count(*) FROM pg_enum WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'KBLICategory')")
    echo -e "${BLUE}→ Enum values: $ENUM_COUNT/21${NC}"
else
    echo -e "${RED}✗ KBLICategory enum not found${NC}"
    echo -e "${YELLOW}→ Run migration: docker exec sigura-db psql -U sigura -d sigura_production -f /tmp/migrate_to_kbli_category.sql${NC}"
fi

# Step 9: App logs
echo -e "\n${YELLOW}📋 Step 9: Recent App Logs${NC}"
echo "-----------------------------------"
docker logs sigura-app --tail=15 2>&1 | grep -E "(error|Error|ERROR|ready|Ready|READY|listen)" || echo "No relevant logs found"

# Summary
echo -e "\n${YELLOW}📊 SUMMARY${NC}"
echo "-----------------------------------"
CONTAINER_OK=$(docker ps | grep -c sigura)
DB_OK=$(docker exec sigura-db pg_isready -U sigura 2>&1 | grep -c "accepting")
PRISMA_OK=$(echo "$PRISMA_TEST" | grep -c "PostgreSQL")

echo "Containers running: $CONTAINER_OK/2"
echo "Database ready: $([ $DB_OK -eq 1 ] && echo 'YES' || echo 'NO')"
echo "Prisma connected: $([ $PRISMA_OK -eq 1 ] && echo 'YES' || echo 'NO')"

if [ $CONTAINER_OK -eq 2 ] && [ $DB_OK -eq 1 ] && [ $PRISMA_OK -eq 1 ]; then
    echo -e "\n${GREEN}✅ All checks passed! Connection should work.${NC}"
    echo -e "${YELLOW}→ If still failing, restart app: docker restart sigura-app${NC}"
else
    echo -e "\n${RED}❌ Some checks failed. Review output above.${NC}"
fi
