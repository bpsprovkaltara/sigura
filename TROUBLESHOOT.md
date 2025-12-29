# Troubleshooting: Database Connection Failed

## Error: `datasource.url property is required`

Ini terjadi karena environment variable `DATABASE_URL` tidak ter-load di container.

## 🚀 Solusi Tercepat (RECOMMENDED)

Jalankan script perbaikan otomatis:
```bash
./quick-fix.sh
```

Script ini akan secara otomatis:
- Memeriksa DATABASE_URL di container
- Recreate containers dengan environment variables loaded
- Menunggu database dan app ready
- Regenerate Prisma client
- Test koneksi database dan HTTP endpoint

**Jika masih gagal, lanjutkan ke solusi manual di bawah.**

---

## ✅ Solusi Manual (Di Production Server)

### Opsi 1: Restart dengan Environment Loaded
```bash
# Stop semua container
docker-compose down

# Start dengan recreate
docker-compose up -d --force-recreate

# Wait untuk database ready
sleep 10

# Verify environment variable
docker exec sigura-app env | grep DATABASE_URL

# Test connection
docker exec sigura-app sh -c 'echo "SELECT 1" | bunx prisma db execute --stdin'
```

### Opsi 2: Manual Environment Check
```bash
# 1. Check if DATABASE_URL is set
docker exec sigura-app printenv DATABASE_URL

# Expected output:
# postgresql://sigura:sigura_password_2026@db:5432/sigura_production

# 2. If NOT SET, recreate container
docker-compose up -d --force-recreate app

# 3. If STILL not set, check docker-compose config
docker-compose config | grep DATABASE_URL
```

### Opsi 3: Direct Database Test (Bypass Prisma)
```bash
# Test database directly
docker exec sigura-app sh -c 'bunx prisma db execute --url="postgresql://sigura:sigura_password_2026@db:5432/sigura_production" --stdin <<< "SELECT 1"'
```

## 🔍 Debug Steps

### 1. Verify Docker Compose Configuration
```bash
# Show parsed docker-compose.yml
docker-compose config

# Look for environment section under app service
# DATABASE_URL should be: postgresql://sigura:sigura_password_2026@db:5432/sigura_production
```

### 2. Check Container Environment
```bash
# List ALL environment variables in container
docker exec sigura-app env

# Search specifically for DATABASE_URL
docker exec sigura-app env | grep -i database

# Check if .env file exists in container (it shouldn't be needed)
docker exec sigura-app ls -la .env
```

### 3. Test Database Connection Methods

**Method A: Using psql directly**
```bash
docker exec sigura-app sh -c 'PGPASSWORD=sigura_password_2026 psql -h db -U sigura -d sigura_production -c "SELECT version();"'
```

**Method B: Using Prisma with explicit URL**
```bash
docker exec sigura-app bunx prisma db execute \
  --url="postgresql://sigura:sigura_password_2026@db:5432/sigura_production" \
  --stdin <<< "SELECT 1"
```

**Method C: Check if Prisma can read schema**
```bash
docker exec sigura-app bunx prisma validate
```

## 🛠️ Fixes

### Fix 1: Recreate Containers
```bash
docker-compose down
docker-compose up -d
sleep 10
docker logs sigura-app --tail=20
```

### Fix 2: Add .env file (if needed)
```bash
# Create .env in project root on server
cat > .env << 'ENVEOF'
DATABASE_URL="postgresql://sigura:sigura_password_2026@db:5432/sigura_production"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="changeme_1234567890_secure_key"
DEMO_MODE="false"
ENVEOF

# Rebuild and recreate
docker-compose down
docker-compose up -d --build
```

### Fix 3: Update Dockerfile to Include Schema
Check if `prisma/schema.prisma` is properly copied:
```bash
# Verify schema exists in container
docker exec sigura-app cat prisma/schema.prisma | head -20

# Should show datasource db with env("DATABASE_URL")
```

### Fix 4: Test with Bun Server
```bash
# Try starting the app and check logs
docker logs sigura-app -f

# Look for:
# - "Ready in XXms" (good)
# - "Error: DATABASE_URL" (bad - environment issue)
# - "Prisma" errors (check Prisma client)
```

## 📋 Complete Redeploy Procedure

If all else fails, clean redeploy:

```bash
# 1. Backup database
docker exec sigura-db pg_dump -U sigura sigura_production > backup_emergency.sql

# 2. Stop everything
docker-compose down -v  # -v removes volumes (careful!)

# 3. Clean up
docker system prune -f

# 4. Start fresh
docker-compose up -d

# 5. Wait for database
sleep 15

# 6. Restore data
docker exec -i sigura-db psql -U sigura -d sigura_production < backup_emergency.sql

# 7. Run migration
docker cp prisma/migrations/migrate_to_kbli_category.sql sigura-db:/tmp/
docker exec sigura-db psql -U sigura -d sigura_production -f /tmp/migrate_to_kbli_category.sql

# 8. Regenerate Prisma client
docker exec sigura-app bunx prisma generate

# 9. Restart app
docker restart sigura-app

# 10. Verify
sleep 5
curl http://localhost:3000/api/auth/providers
```

## ✅ Verification Checklist

After applying fixes:

- [ ] `docker ps` shows both containers running
- [ ] `docker logs sigura-db` shows "ready to accept connections"
- [ ] `docker logs sigura-app` shows "Ready in XXms"
- [ ] `docker exec sigura-app env | grep DATABASE_URL` returns the URL
- [ ] `curl http://localhost:3000` returns HTML
- [ ] Login works on web interface
- [ ] Can create new business with KBLI category

## 🆘 Still Not Working?

Run comprehensive diagnostics:
```bash
./debug-db.sh > debug-output.txt 2>&1
cat debug-output.txt
```

Share the output for further investigation.
