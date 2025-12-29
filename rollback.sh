#!/bin/bash

# SIGURA Rollback Script
# Usage: ./rollback.sh <backup-file.sql> [commit-hash]

set -e

echo "🔄 SIGURA Rollback Script"
echo "================================"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Check arguments
if [ -z "$1" ]; then
  echo -e "${RED}Error: Backup file required${NC}"
  echo "Usage: ./rollback.sh <backup-file.sql> [commit-hash]"
  echo ""
  echo "Available backups:"
  ls -lht backup_*.sql 2>/dev/null | head -5 || echo "No backups found"
  exit 1
fi

BACKUP_FILE=$1
COMMIT_HASH=$2

# Verify backup file exists
if [ ! -f "$BACKUP_FILE" ]; then
  echo -e "${RED}Error: Backup file not found: $BACKUP_FILE${NC}"
  exit 1
fi

echo -e "${YELLOW}⚠️  WARNING: This will rollback your deployment!${NC}"
echo -e "Backup file: ${GREEN}$BACKUP_FILE${NC}"
if [ -n "$COMMIT_HASH" ]; then
  echo -e "Git commit: ${GREEN}$COMMIT_HASH${NC}"
fi
echo ""
read -p "Continue? (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
  echo "Rollback cancelled"
  exit 0
fi

# Step 1: Stop containers
echo -e "\n${YELLOW}🛑 Step 1: Stopping containers...${NC}"
docker-compose down

# Step 2: Restore database
echo -e "\n${YELLOW}💾 Step 2: Restoring database from backup...${NC}"
docker-compose up -d db
sleep 3
docker exec -i sigura-db psql -U sigura -d sigura_production < "$BACKUP_FILE"
echo -e "${GREEN}✓ Database restored${NC}"

# Step 3: Rollback code (if commit hash provided)
if [ -n "$COMMIT_HASH" ]; then
  echo -e "\n${YELLOW}📦 Step 3: Rolling back code to commit $COMMIT_HASH...${NC}"
  git checkout "$COMMIT_HASH"
  echo -e "${GREEN}✓ Code rolled back${NC}"
else
  echo -e "\n${YELLOW}⏭️  Step 3: Skipping code rollback (no commit hash provided)${NC}"
fi

# Step 4: Rebuild image
echo -e "\n${YELLOW}🔨 Step 4: Rebuilding Docker image...${NC}"
export DOCKER_BUILDKIT=1
docker-compose build app

# Step 5: Start services
echo -e "\n${YELLOW}▶️  Step 5: Starting services...${NC}"
docker-compose up -d

# Step 6: Wait and verify
echo -e "\n${YELLOW}⏳ Step 6: Waiting for services...${NC}"
sleep 5

if docker ps | grep -q sigura-app; then
  echo -e "${GREEN}✓ App container running${NC}"
else
  echo -e "${RED}✗ App container failed to start${NC}"
  docker logs sigura-app --tail=50
  exit 1
fi

# Step 7: Show status
echo -e "\n${YELLOW}📋 Deployment status:${NC}"
docker logs sigura-app --tail=10

echo -e "\n${GREEN}================================${NC}"
echo -e "${GREEN}✅ Rollback completed!${NC}"
echo -e "${GREEN}================================${NC}"
echo -e "\nCheck logs: ${YELLOW}docker logs -f sigura-app${NC}"
