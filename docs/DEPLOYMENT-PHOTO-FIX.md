# Fix Foto Tidak Muncul di Docker Deployment

## Masalah

Ketika deploy aplikasi dengan Docker + Cloudflare:
- Foto yang di-upload **tidak muncul** di popup marker
- Foto tersimpan tapi path tidak accessible
- Container restart = foto hilang

## Root Cause

1. **Uploads tidak persistent**: File di-upload ke `/app/public/uploads/photos/` di dalam container, hilang saat restart
2. **Next.js standalone**: Folder `public` di-copy saat build, tapi file upload baru tidak ter-serve

## ✅ Solusi yang Sudah Diterapkan

### 1. Volume Mount untuk Persistent Storage

**File**: `docker-compose.yml` (line 53-54)

```yaml
volumes:
  - uploads_data:/app/public/uploads  # ✅ Persistent volume
```

Dan definition di bagian bawah (line 75-76):

```yaml
volumes:
  uploads_data:
    driver: local
```

### 2. Dockerfile - Create Uploads Folder

**File**: `Dockerfile` (line 58-60)

```dockerfile
RUN mkdir -p /app/public/uploads/photos && \
    chown -R nextjs:nodejs /app/public/uploads
```

Ini memastikan:
- Folder uploads ada saat container start
- User `nextjs` punya permission write

## 🚀 Cara Deploy

### Step 1: Rebuild Docker Image

```bash
# Stop container yang running
docker-compose down

# Rebuild dengan changes baru
docker-compose build --no-cache

# Start container
docker-compose up -d
```

### Step 2: Verify Uploads Volume

```bash
# Check volume exists
docker volume ls | grep uploads

# Inspect volume location
docker volume inspect pustaka_uploads_data
```

### Step 3: Test Upload

1. Buka aplikasi
2. Tambah business baru dengan foto
3. **Check logs**:
   ```bash
   docker-compose logs -f app
   ```

   Harus muncul:
   ```
   ✅ Photo uploaded: /uploads/photos/xxx.jpg (123KB)
   ```

4. **Check file exists di container**:
   ```bash
   docker-compose exec app ls -lah /app/public/uploads/photos/
   ```

5. **Test restart persistence**:
   ```bash
   docker-compose restart app
   # Foto harus masih ada setelah restart
   docker-compose exec app ls -lah /app/public/uploads/photos/
   ```

### Step 4: Check di Browser

1. Klik marker business
2. Foto harus muncul di popup
3. **Jika tidak muncul**, check Network tab (F12):
   - Request foto: `/uploads/photos/xxx.jpg`
   - Response harus **200 OK**
   - Jika **404**, ada masalah serving

## 🔧 Troubleshooting

### Problem 1: Foto masih tidak muncul setelah upload

**Check 1: File ada di container?**
```bash
docker-compose exec app ls -lah /app/public/uploads/photos/
```

**Jika file TIDAK ada:**
- Check permissions: `chown nextjs:nodejs` sudah benar?
- Check upload API logs: `docker-compose logs app | grep upload`

**Jika file ADA tapi tidak accessible via HTTP:**
- Check Next.js serving static files
- Check Cloudflare cache settings

**Check 2: Permission issue?**
```bash
# Check who owns the file
docker-compose exec app ls -l /app/public/uploads/photos/

# Should be:
# -rw-r--r-- 1 nextjs nodejs 12345 Dec 22 10:00 xxx.jpg
```

**Fix permission:**
```bash
docker-compose exec app chown -R nextjs:nodejs /app/public/uploads
```

### Problem 2: Foto hilang setelah restart

**Verify volume mount:**
```bash
# Check volume is mounted
docker-compose exec app df -h | grep uploads

# Should show:
# /dev/xxx   10G   100M   9.9G   1% /app/public/uploads
```

**Check docker-compose.yml:**
```yaml
volumes:
  - uploads_data:/app/public/uploads  # ✅ Harus ada
```

### Problem 3: Cloudflare tidak serve foto

**Check Cloudflare settings:**

1. **Page Rules** - Bypass cache untuk uploads:
   ```
   URL: *yourdomain.com/uploads/*
   Cache Level: Bypass
   ```

2. **Caching** → Configuration:
   - Browser Cache TTL: Respect Existing Headers
   - Always Online: OFF untuk `/uploads/*`

3. **Speed** → Optimization:
   - Auto Minify: **OFF** untuk images
   - Mirage: Test dengan ON/OFF

## 📊 Monitoring

### Check Storage Usage

```bash
# Volume size
docker system df -v | grep uploads

# Files count
docker-compose exec app find /app/public/uploads -type f | wc -l

# Total size
docker-compose exec app du -sh /app/public/uploads
```

### Cleanup Old Photos (Optional)

```bash
# Delete photos older than 30 days
docker-compose exec app find /app/public/uploads/photos -type f -mtime +30 -delete

# Delete temp files
docker-compose exec app find /app/public/uploads/photos -name "temp-*" -delete
```

## 🎯 Alternative: External Storage (Production)

Untuk production yang lebih scalable, gunakan external storage:

### Option A: Cloudflare R2 (Recommended)

1. **Install AWS SDK v3**:
   ```bash
   npm install @aws-sdk/client-s3
   ```

2. **Update upload route** untuk upload ke R2
3. **Benefit**: CDN, scalable, backup otomatis

### Option B: AWS S3

Similar dengan R2, tapi dengan pricing berbeda.

### Option C: Lokal dengan NFS

Jika punya NFS server di home network:

```yaml
volumes:
  uploads_data:
    driver: local
    driver_opts:
      type: nfs
      o: addr=192.168.1.100,rw
      device: ":/mnt/nfs/uploads"
```

## 📝 Summary

**Yang Sudah Diperbaiki:**
1. ✅ Volume mount untuk persistent storage
2. ✅ Dockerfile create uploads folder dengan permissions
3. ✅ Docker-compose configuration

**Next Deploy:**
```bash
docker-compose down
docker-compose build --no-cache
docker-compose up -d
```

**Verify:**
- Upload foto → Check muncul di popup
- Restart container → Foto masih ada
- Check Cloudflare → Tidak cache/compress uploads

Foto seharusnya sudah muncul dengan baik! 🎉
