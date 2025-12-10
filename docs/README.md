# SIGURA - Dokumentasi

Dokumentasi lengkap untuk SIGURA (Sistem Geotagging Usaha Kalimantan Utara).

## 📁 Struktur Dokumentasi

### 🚀 Setup Guides (`setup/`)
Panduan instalasi dan konfigurasi awal:
- **[HTTPS_SETUP.md](setup/HTTPS_SETUP.md)** - Setup HTTPS untuk development (required untuk PWA)
- **[DATABASE_SETUP.md](setup/DATABASE_SETUP.md)** - Setup database PostgreSQL
- **[PWA_ICONS_GUIDE.md](setup/PWA_ICONS_GUIDE.md)** - Generate PWA icons
- **[QUICK_START.md](setup/QUICK_START.md)** - Quick start guide

### 🧪 Testing Guides (`testing/`)
Panduan testing fitur-fitur aplikasi:
- **[TESTING_GEOTAGGING.md](testing/TESTING_GEOTAGGING.md)** - Test fitur capture foto & save geotagging
- **[TESTING_SYNC.md](testing/TESTING_SYNC.md)** - Test fitur sync data offline ke server
- **[TESTING_GUIDE.md](testing/TESTING_GUIDE.md)** - General testing guide

### 🎯 Feature Documentation (`features/`)
Dokumentasi fitur-fitur aplikasi:
- **[SLS_IMPLEMENTATION_GUIDE.md](features/SLS_IMPLEMENTATION_GUIDE.md)** - Implementasi auto-detect SLS
- **[IMPORT_SLS_GUIDE.md](features/IMPORT_SLS_GUIDE.md)** - Import 3,155 SLS boundaries

### 🐛 Troubleshooting (`troubleshooting/`)
Panduan debug dan fix masalah:
- **[CAMERA_DEBUG.md](troubleshooting/CAMERA_DEBUG.md)** - Fix camera black screen
- **[SLS_POLYGON_FIX.md](troubleshooting/SLS_POLYGON_FIX.md)** - Fix polygon SLS tidak muncul

### 📊 Analysis & Research (`analysis/`)
Analisa dan riset teknis:
- **[PHOTO_STORAGE_ANALYSIS.md](analysis/PHOTO_STORAGE_ANALYSIS.md)** - Analisa strategi penyimpanan foto (base64 vs file storage)

### 📦 Archive (`archive/`)
Dokumentasi lama/deprecated:
- **[SIGURA_RENAME.md](archive/SIGURA_RENAME.md)** - Riwayat rename aplikasi
- **[RENAME_SUMMARY.md](archive/RENAME_SUMMARY.md)** - Summary rename process
- **[QUICK_SETUP_SLS.md](archive/QUICK_SETUP_SLS.md)** - Old SLS setup guide

## 🎓 Learning Path

### 1. Untuk Developer Baru
```
1. setup/QUICK_START.md         → Quick start
2. setup/HTTPS_SETUP.md          → Setup HTTPS development
3. setup/DATABASE_SETUP.md       → Setup database
4. features/SLS_IMPLEMENTATION_GUIDE.md  → Understand SLS feature
```

### 2. Untuk Testing
```
1. testing/TESTING_GEOTAGGING.md → Test geotagging workflow
2. testing/TESTING_SYNC.md       → Test sync functionality
```

### 3. Jika Ada Masalah
```
1. troubleshooting/CAMERA_DEBUG.md    → Camera issues
2. troubleshooting/SLS_POLYGON_FIX.md → Map polygon issues
```

## 🔧 Quick Commands

```bash
# Setup
npm install
npm run db:push
npm run import:sls
npm run create:admin

# Development
npm run dev:https

# Testing
npm run test:db
npm run test:sls
npm run test:sync

# Database
npm run db:studio

# Utilities
npm run create:offline-data
npm run simulate:sync
```

## 📚 External Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [Prisma Documentation](https://www.prisma.io/docs)
- [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/)
- [NextAuth.js](https://next-auth.js.org/)

## 🆘 Need Help?

1. Check troubleshooting docs di folder `troubleshooting/`
2. Review testing guides di folder `testing/`
3. Check feature documentation di folder `features/`

---

**Last Updated:** 9 Desember 2025
**Version:** 0.1.0
