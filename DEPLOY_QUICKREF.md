# 🚀 Quick Reference - Deploy ke Production

## 🎯 One-Command Deploy

```bash
./deploy.sh
```

**Flags:**
- `--skip-backup` - Skip database backup (not recommended)
- `--no-cache` - Build tanpa cache Docker (clean build)

## 📋 Manual Step-by-Step

### 1. Preparation (Local)
```bash
# Commit changes
git add -A
git commit -m "your message"
git push origin main
```

### 2. Deploy (Production Server)
```bash
# SSH ke server
ssh user@your-server

# Navigate to project
cd /path/to/pustaka

# Run deployment script
./deploy.sh
```

## 🔧 Manual Commands (Jika Script Gagal)

### Database Migration
```bash
# Backup
docker exec sigura-db pg_dump -U sigura sigura_production > backup.sql

# Run migration
docker cp prisma/migrations/migrate_to_kbli_category.sql sigura-db:/tmp/
docker exec sigura-db psql -U sigura -d sigura_production -f /tmp/migrate_to_kbli_category.sql

# Verify
docker exec sigura-db psql -U sigura -d sigura_production -c "\dT+ KBLICategory"
```

### Build & Deploy
```bash
# Stop
docker-compose down

# Build (with BuildKit)
export DOCKER_BUILDKIT=1
docker-compose build app

# Start
docker-compose up -d

# Check logs
docker logs -f sigura-app
```

### Verify Deployment
```bash
# Container status
docker ps

# Database connection
docker exec sigura-app bunx prisma db execute --stdin <<< "SELECT 1"

# Test endpoint
curl http://localhost:3000/api/auth/providers

# Check enum
docker exec sigura-db psql -U sigura -d sigura_production -c "SELECT typname, enumlabel FROM pg_type JOIN pg_enum ON pg_type.oid = pg_enum.enumtypid WHERE typname = 'KBLICategory' LIMIT 5;"
```

## 🆘 Troubleshooting

### DATABASE_URL Not Loading (Most Common)
```bash
# Quick automated fix
./quick-fix.sh

# Manual check
docker exec sigura-app env | grep DATABASE_URL

# Manual fix
docker-compose down
docker-compose up -d --force-recreate
```

### Build Stuck
```bash
# Check resources
docker system df
docker stats

# Clean up
docker system prune -f

# Restart Docker (WSL2)
sudo systemctl restart docker
```

### Database Issues
```bash
# Check connection
docker exec sigura-db psql -U sigura -d sigura_production -c "SELECT version();"

# Check enum exists
docker exec sigura-db psql -U sigura -d sigura_production -c "\dT"

# Restore backup
docker exec -i sigura-db psql -U sigura -d sigura_production < backup.sql
```

### Container Won't Start
```bash
# Check logs
docker logs sigura-app --tail=100

# Check environment
docker exec sigura-app env | grep DATABASE_URL

# Regenerate Prisma
docker exec sigura-app bunx prisma generate

# Restart
docker restart sigura-app
```

## 🔄 Rollback

```bash
# Stop containers
docker-compose down

# Restore database
docker exec -i sigura-db psql -U sigura -d sigura_production < backup_YYYYMMDD_HHMMSS.sql

# Checkout previous commit
git log --oneline -5
git checkout <previous-commit-hash>

# Rebuild
docker-compose build app
docker-compose up -d
```

## 📊 Monitoring

```bash
# Container stats
docker stats sigura-app

# Logs (live)
docker logs -f sigura-app

# Logs (last hour)
docker logs sigura-app --since 1h

# Errors only
docker logs sigura-app 2>&1 | grep -i error

# Database connections
docker exec sigura-db psql -U sigura -d sigura_production -c "SELECT count(*) FROM pg_stat_activity WHERE datname='sigura_production';"
```

## 🎯 Common Tasks

### Update Code Only (No DB Changes)
```bash
git pull
docker-compose down
docker-compose up -d --build
```

### Update Database Schema
```bash
# 1. Backup first!
docker exec sigura-db pg_dump -U sigura sigura_production > backup.sql

# 2. Run migration
docker cp prisma/migrations/your-migration.sql sigura-db:/tmp/
docker exec sigura-db psql -U sigura -d sigura_production -f /tmp/your-migration.sql

# 3. Regenerate Prisma client
docker exec sigura-app bunx prisma generate

# 4. Restart app
docker restart sigura-app
```

### View Application Logs
```bash
# All logs
docker logs sigura-app

# Follow logs
docker logs -f sigura-app

# Last 50 lines
docker logs sigura-app --tail=50

# Since 10 minutes ago
docker logs sigura-app --since 10m
```

### Check Performance
```bash
# Container resource usage
docker stats sigura-app --no-stream

# Database queries
docker exec sigura-db psql -U sigura -d sigura_production -c "SELECT query, state FROM pg_stat_activity WHERE state != 'idle';"

# Test response time
time curl -s http://localhost:3000 > /dev/null
```

## 📝 Environment Variables

Update in `docker-compose.yml` atau `.env`:

```yaml
environment:
  DATABASE_URL: postgresql://sigura:password@db:5432/sigura_production
  NEXTAUTH_URL: http://your-domain:3000
  NEXTAUTH_SECRET: your-secret-key-here
  DEMO_MODE: "false"
  NODE_ENV: production
```

Reload after changes:
```bash
docker-compose down
docker-compose up -d
```
