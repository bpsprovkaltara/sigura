# Panduan Deploy SIGURA ke Production (Docker)

## Prerequisites
- WSL2 dengan Docker terinstall
- Access ke server production
- Git repository terbaru

## Langkah Deploy

### 1. Commit & Push Perubahan

```bash
# Di local machine (Mac)
git add -A
git commit -m "feat: migrate to Bun, optimize Docker, update KBLICategory enum, fix logout"
git push origin main
```

### 2. Pull di Server Production

```bash
# SSH ke server production
ssh user@your-server

# Navigate ke project directory
cd /path/to/pustaka

# Pull latest changes
git pull origin main
```

### 3. Backup Database (PENTING!)

```bash
# Backup database sebelum migration
docker exec sigura-db pg_dump -U sigura sigura_production > backup_$(date +%Y%m%d_%H%M%S).sql

# Verify backup
ls -lh backup_*.sql
```

### 4. Run Database Migration

**Opsi A: Via Docker Exec (Recommended)**
```bash
# Copy migration SQL ke container
docker cp prisma/migrations/migrate_to_kbli_category.sql sigura-db:/tmp/

# Run migration
docker exec sigura-db psql -U sigura -d sigura_production -f /tmp/migrate_to_kbli_category.sql

# Verify migration
docker exec sigura-db psql -U sigura -d sigura_production -c "SELECT typname, enumlabel FROM pg_type JOIN pg_enum ON pg_type.oid = pg_enum.enumtypid WHERE typname = 'KBLICategory' LIMIT 5;"
```

**Opsi B: Via Host (jika port 5432 exposed)**
```bash
psql -h localhost -U sigura -d sigura_production -f prisma/migrations/migrate_to_kbli_category.sql
```

### 5. Stop Running Containers

```bash
docker-compose down
```

### 6. Build New Image dengan BuildKit

```bash
# Enable BuildKit untuk cache optimization
export DOCKER_BUILDKIT=1

# Build dengan no-cache untuk clean build
docker-compose build --no-cache app

# Atau build dengan cache (lebih cepat untuk rebuild)
docker-compose build app
```

**Expected build time:**
- First build: ~2-3 minutes
- Rebuild (cached): ~30-60 seconds

### 7. Start Services

```bash
# Start in detached mode
docker-compose up -d

# Watch logs
docker-compose logs -f app
```

### 8. Verify Deployment

```bash
# Check container status
docker-compose ps

# Check app logs
docker logs sigura-app --tail=50

# Check database connection
docker exec sigura-app bunx prisma db execute --stdin <<< "SELECT 1"

# Test endpoint
curl http://localhost:3000/api/auth/providers
```

### 9. Test in Browser

1. Open http://your-server:3000
2. Login dengan credentials
3. Test create business dengan category KBLI 2025
4. Test logout functionality

## Troubleshooting

### Build Stuck pada "npm run build:node"
```bash
# Check Docker resources
docker system df

# Clean up if needed
docker system prune -f

# Increase memory in .wslconfig (Windows: %USERPROFILE%\.wslconfig)
[wsl2]
memory=8GB
processors=4
```

### Database Migration Failed
```bash
# Restore from backup
docker exec -i sigura-db psql -U sigura -d sigura_production < backup_YYYYMMDD_HHMMSS.sql

# Check enum exists
docker exec sigura-db psql -U sigura -d sigura_production -c "\dT+ KBLICategory"
```

### Container Won't Start
```bash
# Check logs
docker logs sigura-app

# Check if ports are in use
netstat -tuln | grep 3000

# Restart Docker
sudo systemctl restart docker
```

### Prisma Client Mismatch
```bash
# Regenerate Prisma client in container
docker exec sigura-app bunx prisma generate

# Restart container
docker restart sigura-app
```

## Rollback Procedure

### If deployment fails:

```bash
# 1. Stop new containers
docker-compose down

# 2. Restore database
docker exec -i sigura-db psql -U sigura -d sigura_production < backup_YYYYMMDD_HHMMSS.sql

# 3. Checkout previous commit
git log --oneline -5  # Find previous commit hash
git checkout <previous-commit-hash>

# 4. Rebuild and start
docker-compose build app
docker-compose up -d
```

## Performance Monitoring

```bash
# Check container stats
docker stats sigura-app

# Check logs for errors
docker logs sigura-app --since 10m | grep -i error

# Check database connections
docker exec sigura-db psql -U sigura -d sigura_production -c "SELECT count(*) FROM pg_stat_activity WHERE datname='sigura_production';"
```

## Updates Made in This Deploy

1. **Bun Runtime** - Faster startup (~85ms vs ~500ms)
2. **Optimized Docker** - BuildKit cache, selective COPY
3. **KBLICategory Enum** - A-U categories for KBLI 2025
4. **Logout Improvements** - Error handling & loading states
5. **Build Optimizations** - Webpack instead of Turbopack for stability

## Environment Variables

Ensure these are set in `.env` or `docker-compose.yml`:

```env
DATABASE_URL=postgresql://sigura:sigura_password_2026@db:5432/sigura_production
NEXTAUTH_URL=http://your-domain:3000
NEXTAUTH_SECRET=your-secure-secret-key
DEMO_MODE=false
NODE_ENV=production
```

## Post-Deployment Checklist

- [ ] Database migration successful
- [ ] Application starts without errors
- [ ] Login/logout works
- [ ] Business creation with new KBLI categories works
- [ ] Existing data intact
- [ ] Performance acceptable (startup < 200ms)
- [ ] No console errors
- [ ] Backup created and stored safely
