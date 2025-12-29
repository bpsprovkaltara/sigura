# 🛠️ Deployment & Troubleshooting Scripts

Kumpulan script untuk deployment dan troubleshooting SIGURA production.

## 📜 Deployment Scripts

### `deploy.sh` - Main Deployment Script ⭐
**Gunakan ini untuk deploy ke production.**

```bash
./deploy.sh                # Deploy normal
./deploy.sh --skip-backup  # Deploy tanpa backup (tidak disarankan)
./deploy.sh --no-cache     # Clean build tanpa cache
```

**Fitur:**
- ✅ Automatic git pull
- ✅ Database backup otomatis
- ✅ Schema change detection
- ✅ Database migration otomatis
- ✅ Environment variable verification (NEW!)
- ✅ Auto container recreation jika DATABASE_URL tidak loaded
- ✅ Prisma client regeneration
- ✅ Comprehensive verification (database, HTTP, logs)
- ✅ Retry mechanism untuk database connection

**Output:**
- Backup file: `backup_YYYYMMDD_HHMMSS.sql`
- Container stats dan logs
- Rollback command

---

### `rollback.sh` - Rollback Script
Rollback ke backup sebelumnya jika deploy gagal.

```bash
./rollback.sh
```

**Fitur:**
- List semua backup files
- Interactive selection
- Database restore
- Container restart

---

## 🔧 Troubleshooting Scripts

### `quick-fix.sh` - Quick Fix untuk DATABASE_URL Issue ⭐
**Gunakan ini jika deploy.sh gagal dengan "DATABASE_URL not set"**

```bash
./quick-fix.sh
```

**Fitur:**
- ✅ Check DATABASE_URL di container
- ✅ Auto recreate containers dengan environment loaded
- ✅ Wait untuk database ready
- ✅ Regenerate Prisma client
- ✅ Test database connection
- ✅ Test HTTP endpoint
- ✅ Diagnostics jika gagal

**Kapan digunakan:**
- Setelah `deploy.sh` gagal dengan error "datasource.url property is required"
- Container running tapi DATABASE_URL tidak ter-set
- Prisma connection error

---

### `debug-db.sh` - Comprehensive Database Diagnostics
Full diagnostic untuk troubleshooting database issues.

```bash
./debug-db.sh
```

**Checks:**
- 📦 Container status (db & app)
- 🏥 Database health (pg_isready)
- 🔐 Environment variables (DATABASE_URL)
- 🌐 Network connectivity (ping db)
- 🔌 Direct database connection (psql)
- 📦 Prisma client status
- 🧪 Prisma connection test
- 📊 Database schema (KBLICategory enum)
- 📋 Recent app logs
- 📊 Summary report

**Output:** Color-coded diagnostic report dengan actionable recommendations.

---

### `fix-deploy.sh` - Quick Fix After Deploy Failure
Quick fix untuk memperbaiki deployment yang gagal.

```bash
./fix-deploy.sh
```

**Fitur:**
- Wait for database ready (30s timeout)
- Regenerate Prisma client
- Restart app container
- Test database connection
- Test HTTP endpoint

**Kapan digunakan:**
- Setelah `deploy.sh` gagal
- Container running tapi app tidak responding
- Database connection timeout

---

### `fix-prisma-env.sh` - Fix Prisma Environment Variables
Khusus untuk memperbaiki DATABASE_URL tidak ter-load.

```bash
./fix-prisma-env.sh
```

**Fitur:**
- Show current DATABASE_URL
- Show expected DATABASE_URL from docker-compose
- Restart containers
- Verify DATABASE_URL loaded
- Test Prisma connection

**Kapan digunakan:**
- Alternatif untuk `quick-fix.sh`
- Debugging environment variable issues

---

## 📚 Documentation

### `DEPLOY.md` - Complete Deployment Guide
Panduan lengkap step-by-step deployment ke production.

**Isi:**
- Prerequisites
- Local preparation
- Production deployment
- Verification steps
- Rollback procedure
- Common issues

### `DEPLOY_QUICKREF.md` - Quick Reference
Quick reference untuk commands yang sering digunakan.

**Isi:**
- One-command deploy
- Manual step-by-step
- Troubleshooting commands
- Rollback commands
- Monitoring commands

### `TROUBLESHOOT.md` - Troubleshooting Guide
Comprehensive troubleshooting guide untuk DATABASE_URL issues.

**Isi:**
- Quick fix (quick-fix.sh)
- Manual fixes (3 options)
- Debug steps
- Complete redeploy procedure
- Verification checklist

---

## 🎯 Usage Flowchart

```
┌─────────────────────────────────────┐
│   Mau deploy perubahan baru?        │
└──────────────┬──────────────────────┘
               │
               ▼
         ./deploy.sh
               │
       ┌───────┴───────┐
       │               │
       ▼               ▼
   ✅ Berhasil     ❌ Gagal
       │               │
       │               ▼
       │      Error: "DATABASE_URL"?
       │               │
       │          ┌────┴────┐
       │          │         │
       │          ▼         ▼
       │    ./quick-fix.sh  Lainnya?
       │          │         │
       │     ┌────┴────┐    ▼
       │     │         │   ./debug-db.sh
       │     ▼         ▼         │
       │  ✅ OK    ❌ Gagal     │
       │     │         │         │
       │     │         └─────────┘
       │     │               │
       │     │               ▼
       │     │      Baca TROUBLESHOOT.md
       │     │               │
       │     │               ▼
       │     │      Manual troubleshooting
       │     │               │
       │     └───────────────┘
       │             │
       ▼             ▼
   Deployment    Rollback?
   successful        │
                     ▼
               ./rollback.sh
```

---

## 🚀 Quick Start

### First Time Deploy
```bash
# 1. Review changes
git log -5 --oneline

# 2. Deploy (creates backup automatically)
./deploy.sh
```

### Deploy Gagal dengan DATABASE_URL Error
```bash
# Quick fix
./quick-fix.sh

# Atau manual
docker-compose down
docker-compose up -d --force-recreate
```

### Deploy Gagal dengan Error Lain
```bash
# Run diagnostics
./debug-db.sh

# Follow recommendations
# or read TROUBLESHOOT.md
```

### Rollback
```bash
# Restore from backup
./rollback.sh

# Select backup file from list
# Containers will restart automatically
```

---

## 💡 Tips

1. **Selalu backup sebelum deploy** - `deploy.sh` melakukan ini otomatis, jangan skip dengan `--skip-backup`

2. **Check logs setelah deploy** - `docker logs -f sigura-app`

3. **Verify endpoint** - `curl http://localhost:3000/api/auth/providers`

4. **Monitor resources** - `docker stats sigura-app`

5. **Simpan backup files** - Backup files di folder root project: `backup_*.sql`

---

## 🆘 Escalation Path

1. **Level 1**: `./quick-fix.sh` - Handles 80% of issues
2. **Level 2**: `./debug-db.sh` - Diagnose complex issues
3. **Level 3**: Read `TROUBLESHOOT.md` - Manual fixes
4. **Level 4**: `./rollback.sh` - Restore previous state
5. **Level 5**: Check Docker logs, review DEPLOY.md

---

## 📝 Script Permissions

Semua scripts harus executable:

```bash
chmod +x deploy.sh
chmod +x rollback.sh
chmod +x quick-fix.sh
chmod +x debug-db.sh
chmod +x fix-deploy.sh
chmod +x fix-prisma-env.sh
```

Atau set all at once:
```bash
chmod +x *.sh
```
