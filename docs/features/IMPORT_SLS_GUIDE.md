# Panduan Import Data SLS

## ❌ Error yang Terjadi

Error: `User 'user' was denied access on the database 'pustaka.public'`

Ini terjadi karena user database tidak memiliki permission yang cukup untuk write ke database.

## ✅ Solusi: Fix Database Permission

### Option 1: Update DATABASE_URL di .env (Recommended)

1. Buka file `.env`
2. Update `DATABASE_URL` dengan user yang punya full access:

```env
# Ganti dengan credentials yang benar
DATABASE_URL="postgresql://USERNAME:PASSWORD@localhost:5432/pustaka"
```

Contoh:
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/pustaka"
```

### Option 2: Grant Permission ke User yang Ada

Jika Anda menggunakan PostgreSQL, run command berikut:

```bash
# Login ke psql sebagai postgres superuser
psql -U postgres

# Grant permissions
GRANT ALL PRIVILEGES ON DATABASE pustaka TO "user";
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO "user";
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO "user";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO "user";

# Exit
\q
```

### Option 3: Create User Baru dengan Full Permission

```sql
-- Login sebagai postgres
psql -U postgres

-- Create user baru
CREATE USER pustaka_admin WITH PASSWORD 'your_secure_password';

-- Grant all privileges
GRANT ALL PRIVILEGES ON DATABASE pustaka TO pustaka_admin;
ALTER DATABASE pustaka OWNER TO pustaka_admin;

-- Connect to database
\c pustaka

-- Grant schema permissions
GRANT ALL PRIVILEGES ON SCHEMA public TO pustaka_admin;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO pustaka_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO pustaka_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO pustaka_admin;

\q
```

Kemudian update `.env`:
```env
DATABASE_URL="postgresql://pustaka_admin:your_secure_password@localhost:5432/pustaka"
```

## 🔄 Setelah Fix Permission

### 1. Test Connection

```bash
# Test prisma connection
npx prisma db pull
```

Jika berhasil, Anda akan melihat schema ter-pull tanpa error.

### 2. Generate Prisma Client

```bash
npx prisma generate
```

### 3. Run Import Script

```bash
npm run import:sls
```

Output yang diharapkan:
```
Reading GeoJSON file: /Users/fachri/Projects/pustaka/final_provbysls_20241.geojson
Found 3155 SLS features to import

Starting import...

Progress: 100/3155 (3%)
Progress: 200/3155 (6%)
...
Progress: 3100/3155 (98%)

============================================================
Import Summary:
============================================================
✅ Successfully imported: 3155
❌ Failed: 0
⚠️  Skipped: 0
📊 Total: 3155
============================================================

✓ Total SLS boundaries in database: 3155

Sample records:
  1. 65011200050001 - RT 01 (MENTARANG HULU, MALINAU)
  2. 65011200040001 - RT 01 (MENTARANG HULU, MALINAU)
  ...

✨ Import completed successfully!
```

## 🧪 Verify Import

### Check Database

```bash
# Open Prisma Studio
npm run db:studio

# Atau via psql
psql -U postgres -d pustaka
```

```sql
-- Count total SLS
SELECT COUNT(*) FROM "SLSBoundary";

-- Sample records
SELECT "slsCode", "slsName", "kecamatan", "kabupaten"
FROM "SLSBoundary"
LIMIT 10;

-- Check by kabupaten
SELECT "kabupaten", COUNT(*)
FROM "SLSBoundary"
GROUP BY "kabupaten"
ORDER BY COUNT(*) DESC;
```

### Test API Endpoint

```bash
# Test load boundaries
curl http://localhost:3000/api/sls-boundaries

# Test detect SLS (contoh koordinat)
curl -X POST http://localhost:3000/api/detect-sls \
  -H "Content-Type: application/json" \
  -d '{"latitude": 3.5, "longitude": 116.5}'
```

## 🎯 Langkah Selanjutnya Setelah Import

1. **Restart Development Server**
   ```bash
   npm run dev:https
   ```

2. **Test Auto-detect SLS**
   - Buka aplikasi di browser
   - Login sebagai enumerator
   - Buka halaman geotagging
   - Allow location permission
   - Lihat apakah SLS terdeteksi otomatis

3. **Verify di Map**
   - Check apakah polygon SLS muncul di map
   - Toggle button "Batas SLS" untuk show/hide

## 📊 Statistik Data SLS

Berdasarkan file `final_provbysls_20241.geojson`:

- **Total SLS**: 3,155 features
- **Provinsi**: Kalimantan Utara
- **Kabupaten**: Berbagai kabupaten di Kaltara
- **Format**: MultiPolygon GeoJSON
- **File Size**: 12 MB

## 🆘 Troubleshooting

### Import Masih Gagal Setelah Fix Permission

1. **Restart PostgreSQL**
   ```bash
   # Mac (dengan Homebrew)
   brew services restart postgresql@14

   # Atau
   pg_ctl restart -D /usr/local/var/postgresql@14
   ```

2. **Check PostgreSQL Running**
   ```bash
   ps aux | grep postgres
   ```

3. **Check Connection String**
   - Pastikan host, port, username, password benar
   - Test dengan `psql`:
     ```bash
     psql "postgresql://USERNAME:PASSWORD@localhost:5432/pustaka"
     ```

### Import Terlalu Lambat

Jika import lambat (>5 menit), consider:

1. **Batch Insert** (modify script)
2. **Disable Logging** sementara
3. **Increase Database Resources**

### Duplicate Key Error

Jika error "duplicate key", database sudah ada data SLS. Options:

1. **Delete existing data**:
   ```sql
   DELETE FROM "SLSBoundary";
   ```

2. **Or skip** (script sudah menggunakan `upsert`)

## 📝 Notes

- Import script menggunakan `upsert`, jadi aman untuk run multiple times
- Progress indicator muncul setiap 100 records
- Total waktu import: sekitar 2-5 menit (tergantung specs)
- Setelah import, file GeoJSON bisa dihapus jika mau (data sudah di database)

## 🔐 Security

**PENTING**: Jangan commit file `.env` ke git!

File `.gitignore` sudah mengignore `.env*`, tapi double-check:

```bash
git status
```

Pastikan `.env` tidak muncul di list.

---

Jika masih ada masalah, check:
1. PostgreSQL service running
2. Database `pustaka` exists
3. User punya permission
4. Connection string benar di `.env`
