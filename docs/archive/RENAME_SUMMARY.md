# Perubahan Nama Aplikasi: PUSTAKA → SIGURA-GURA

## ✅ Yang Sudah Diubah

### 1. Package Name
**File:** `package.json`
```json
{
  "name": "sigura-gura",  // ← Sebelumnya: "pustaka"
  ...
}
```

### 2. PWA Manifest (App Name yang Muncul di Home Screen)
**File:** `public/manifest.json`
```json
{
  "name": "SIGURA-GURA - Sistem Informasi Geotagging Usaha",
  "short_name": "SIGURA-GURA",
  "description": "Aplikasi geotagging dan updating direktori usaha untuk Sensus Ekonomi 2026 di Kalimantan Utara",
  ...
}
```

**Impact:**
- Nama di home screen Android: **"SIGURA-GURA"**
- Splash screen: **"SIGURA-GURA - Sistem Informasi Geotagging Usaha"**

### 3. Browser Title & Meta Description
**File:** `src/app/layout.tsx`
```typescript
export const metadata: Metadata = {
  title: "SIGURA-GURA - Sistem Informasi Geotagging Usaha",
  description: "Aplikasi geotagging dan updating direktori usaha untuk Sensus Ekonomi 2026 di Kalimantan Utara",
  ...
};
```

**Impact:**
- Browser tab title: **"SIGURA-GURA - Sistem Informasi Geotagging Usaha"**
- SEO meta description updated

### 4. IndexedDB Name
**File:** `src/lib/db.ts`
```typescript
constructor() {
    super("SiguraGuraDB");  // ← Sebelumnya: "AppDatabase"
    ...
}
```

**Impact:**
- Database browser: IndexedDB bernama **"SiguraGuraDB"**

## 📝 Yang TIDAK Diubah (By Design)

### 1. Folder Name
```
/Users/fachri/Projects/pustaka/  ← Tetap "pustaka"
```

**Alasan:** Renaming folder akan break semua absolute paths. Tidak perlu diubah karena hanya development path.

**Jika Ingin Ubah Folder:**
```bash
cd /Users/fachri/Projects
mv pustaka sigura-gura
cd sigura-gura

# Update git remote jika ada
git remote set-url origin <new-url>
```

### 2. PostgreSQL Database Name
```
DATABASE_URL="postgresql://user:password@localhost:5432/pustaka"
                                                              ^^^^^^
                                                              Tetap "pustaka"
```

**Alasan:** Database PostgreSQL sudah dibuat dengan nama "pustaka". Renaming database memerlukan:
- Drop dan recreate database
- Re-import semua data
- Update semua references

**Jika Ingin Ubah Database Name:**
```sql
-- 1. Create new database
CREATE DATABASE sigura_gura;

-- 2. Backup old database
pg_dump -U postgres pustaka > backup_pustaka.sql

-- 3. Restore to new database
psql -U postgres -d sigura_gura < backup_pustaka.sql

-- 4. Update .env
DATABASE_URL="postgresql://user:password@localhost:5432/sigura_gura"

-- 5. Drop old database (optional)
DROP DATABASE pustaka;
```

**Recommendation:** **Tidak perlu ubah** database name. Tidak ada impact ke user.

## 🎯 Kepanjangan SIGURA-GURA

**SIGURA-GURA** = **S**istem **I**nformasi **G**eotagging **U**saha dan **R**encana **A**ksi

Atau bisa juga:
- **SIG** = Sistem Informasi Geografis
- **URA-GURA** = Usaha dan Rencana Aksi

Cocok untuk aplikasi geotagging usaha!

## 📱 Preview Perubahan

### Sebelum:
- Browser tab: "Aplikasi Updating Direktori Usaha"
- PWA home screen: "Updating Usaha"
- Package: `pustaka`

### Sesudah:
- Browser tab: "SIGURA-GURA - Sistem Informasi Geotagging Usaha"
- PWA home screen: "SIGURA-GURA"
- Package: `sigura-gura`

## 🔄 Yang Perlu Dilakukan Setelah Rename

### 1. Clear Browser Cache
User yang sudah install PWA perlu:
```
Settings > Apps > SIGURA-GURA > Storage > Clear Cache
```

Atau uninstall dan install ulang PWA.

### 2. Rebuild PWA Icons (Opsional)

Jika ingin update icon dengan text "SIGURA-GURA":

Edit `scripts/generate-icons.mjs`:
```javascript
// Ganti text di SVG
<text x="50%" y="45%" ...>SG</text>
<text x="50%" y="65%" ...>2026</text>
```

Kemudian run:
```bash
node scripts/generate-icons.mjs
```

### 3. Re-deploy (Production)

Jika sudah deploy, re-deploy dengan:
```bash
npm run build
npm start
```

Atau deploy ulang ke Vercel/Netlify/hosting.

## ✨ Summary

Aplikasi sekarang bernama **SIGURA-GURA** dengan perubahan:

✅ Package name: `sigura-gura`
✅ App title: "SIGURA-GURA - Sistem Informasi Geotagging Usaha"
✅ PWA name: "SIGURA-GURA"
✅ IndexedDB: "SiguraGuraDB"

❌ Folder name: Masih `/pustaka` (tidak perlu diubah)
❌ Database name: Masih `pustaka` (tidak perlu diubah)

User akan melihat **"SIGURA-GURA"** di browser dan home screen! 🎉
