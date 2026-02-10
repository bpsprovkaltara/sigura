# SIGURA - Sistem Geotagging Usaha Kalimantan Utara

Progressive Web App (PWA) untuk updating direktori usaha dalam rangka persiapan **Sensus Ekonomi 2026** di Provinsi Kalimantan Utara.

## 🎯 Fitur Utama

- 📱 **Progressive Web App (PWA)** - Install sebagai app di Android
- 📍 **Auto-detect SLS** - Deteksi otomatis wilayah SLS dari koordinat GPS
- 📷 **Geotagging** - Capture foto usaha dengan metadata lokasi
- 🗺️ **Interactive Map** - Visualisasi polygon 3,155 SLS boundaries
- 💾 **Offline-First** - Bekerja tanpa internet, sync saat online
- 🔄 **Auto-Sync** - Sinkronisasi data otomatis ke server
- 👥 **Multi-User** - Support Admin, Supervisor, Enumerator

## 🚀 Quick Start

### Option 1: Docker Deployment (Recommended)

**Prerequisites:** Docker & Docker Compose

```bash
# Clone repository
git clone <repo-url>
cd pustaka

# Quick deploy (automatic setup)
./scripts/quick-deploy.sh

# Or manual steps
make build
make up
make import-sls
make create-admin
```

**Access:**
- App: http://localhost:3000
- Prisma Studio: http://localhost:5555 (run `make studio` or `docker compose exec app sh scripts/run-studio.sh`)

**Admin Login:**

- Email: `admin@sigura.local`
- Password: `admin123`

📖 **Full Docker Guide:** [DEPLOY.md](./DEPLOY.md)

---

### Option 2: Local Development

**Prerequisites:**

- Node.js 18+ (atau Bun)
- PostgreSQL 14+
- mkcert (untuk HTTPS development)

```bash
# Clone repository
git clone <repo-url>
cd pustaka

# Install dependencies
npm install

# Setup database
npm run db:push

# Import SLS boundaries (3,155 polygons)
npm run import:sls

# Create admin user
npm run create:admin
# Email: admin@sigura.local
# Password: admin123

# Generate SSL certificates (for HTTPS)
# Follow: docs/setup/HTTPS_SETUP.md

# Start development server
npm run dev:https
```

**Access:** `https://192.168.1.84:3001`

## 📊 Tech Stack

- **Framework**: Next.js 16 + React 19
- **Database**: PostgreSQL + Prisma ORM
- **Authentication**: NextAuth.js
- **Maps**: MapLibre GL JS
- **Offline Storage**: IndexedDB (Dexie.js)
- **UI**: Tailwind CSS + Radix UI
- **Forms**: React Hook Form + Zod
- **PWA**: next-pwa

## 📁 Project Structure

```
pustaka/
├── src/
│   ├── app/              # Next.js app router
│   │   ├── api/          # API routes
│   │   ├── admin/        # Admin pages
│   │   ├── login/        # Login page
│   │   └── page.tsx      # Home page (map)
│   ├── components/       # React components
│   │   ├── camera/       # Camera capture
│   │   ├── forms/        # Business form
│   │   ├── map/          # Map component
│   │   └── ui/           # UI components
│   ├── lib/              # Libraries
│   │   ├── db.ts         # IndexedDB (Dexie)
│   │   ├── prisma.ts     # Prisma client
│   │   └── auth.ts       # NextAuth config
│   ├── hooks/            # Custom hooks
│   └── store/            # Zustand stores
├── prisma/
│   └── schema.prisma     # Database schema
├── scripts/              # Utility scripts
│   ├── import-sls.ts     # Import SLS data
│   ├── create-admin.ts   # Create admin user
│   └── test-*.ts         # Test scripts
├── docs/                 # Documentation
│   ├── setup/            # Setup guides
│   ├── testing/          # Testing guides
│   ├── features/         # Feature docs
│   ├── troubleshooting/  # Debug guides
│   └── analysis/         # Technical analysis
├── data/                 # Data files
│   └── final_provbysls_20241.geojson  # SLS boundaries
└── public/               # Static files
    ├── manifest.json     # PWA manifest
    ├── icon-*.png        # PWA icons
    └── offline.html      # Offline fallback
```

## 🚢 Production Deployment

### Quick Deploy to Production
```bash
./deploy.sh
```

**New Enhanced Features:**
- ✅ Auto database backup
- ✅ Schema change detection & migration
- ✅ DATABASE_URL verification with auto-fix
- ✅ Retry mechanism for database connection
- ✅ Comprehensive verification

### Troubleshooting Deployment

Jika deployment gagal dengan error "DATABASE_URL not set":
```bash
./quick-fix.sh
```

Untuk diagnostics lengkap:
```bash
./debug-db.sh
```

### Rollback
```bash
./rollback.sh
```

**Deployment Documentation:**
- 📖 [DEPLOY.md](DEPLOY.md) - Complete deployment guide
- 📖 [DEPLOY_QUICKREF.md](DEPLOY_QUICKREF.md) - Quick reference commands
- 📖 [SCRIPTS.md](SCRIPTS.md) - All deployment & troubleshooting scripts
- 📖 [TROUBLESHOOT.md](TROUBLESHOOT.md) - Troubleshooting DATABASE_URL issues

**Performance & Scaling:**
- ⚡ [PERFORMANCE.md](PERFORMANCE.md) - Performance optimization for 100+ concurrent users
- 🔄 [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) - Migration guide to performance-optimized architecture

---

## 📚 Documentation

Dokumentasi lengkap tersedia di folder [`docs/`](docs/):

- **[Setup Guides](docs/setup/)** - Installation & configuration
- **[Testing Guides](docs/testing/)** - How to test features
- **[Feature Documentation](docs/features/)** - Feature implementation
- **[Troubleshooting](docs/troubleshooting/)** - Debug & fixes
- **[Analysis](docs/analysis/)** - Technical research

Lihat [docs/README.md](docs/README.md) untuk daftar lengkap dokumentasi.

## 🔧 Available Scripts

```bash
# Development
npm run dev              # Start dev server (HTTP)
npm run dev:https        # Start dev server (HTTPS)
npm run build            # Build for production
npm run start            # Start production server

# Database
npm run db:push          # Push Prisma schema to database
npm run db:studio        # Open Prisma Studio
npm run import:sls       # Import SLS boundaries

# Testing
npm run test:db          # Test database connection
npm run test:sls         # Test SLS detection
npm run test:sync        # Test sync status

# Utilities
npm run create:admin         # Create admin user
npm run create:offline-data  # Create test offline data
npm run simulate:sync        # Simulate sync process
```

## 🎯 Key Features

### 1. Geotagging Workflow
```
Camera Capture → Auto-detect GPS → Auto-detect SLS → Fill Form → Save
```

### 2. Offline-First Architecture
```
Online:  Save to Server → Save to IndexedDB (synced)
Offline: Save to IndexedDB (unsynced) → Sync when online
```

### 3. SLS Auto-Detection
- Point-in-polygon algorithm using Turf.js
- 3,155 SLS boundaries covering Kalimantan Utara
- Real-time detection while capturing

## 🌍 Coverage

**Wilayah**: Provinsi Kalimantan Utara
- Kabupaten Bulungan: 935 SLS
- Kabupaten Malinau: 502 SLS
- Kabupaten Nunukan: 1,114 SLS
- Kabupaten Tana Tidung: 156 SLS
- Kota Tarakan: 448 SLS

**Total**: 3,155 SLS Boundaries

## 👥 User Roles

1. **Admin** - Full access, manage users & data
2. **Supervisor** - View all data, monitor enumerators
3. **Enumerator** - Capture geotagging, view own data

## 📱 PWA Features

- ✅ Install as app on Android
- ✅ Offline capability
- ✅ Camera access
- ✅ GPS/Geolocation
- ✅ Background sync
- ✅ App shortcuts

## 🔒 Security

- HTTPS required for production
- Session-based authentication (NextAuth)
- Password hashing (bcrypt)
- Role-based access control (RBAC)
- SQL injection protection (Prisma)

## 🐛 Known Issues

See [docs/troubleshooting/](docs/troubleshooting/) for common issues and fixes.

## 📈 Future Improvements

- [ ] Photo compression before upload
- [ ] Export data to Excel/CSV
- [ ] Dashboard analytics
- [ ] Bulk import from Excel
- [ ] Push notifications
- [ ] CDN for photo storage

## 📄 License

Private - BPS Provinsi Kalimantan Utara

## 🤝 Contributing

Internal project for BPS Kalimantan Utara.

## 📞 Contact

**Developed for**: BPS Provinsi Kalimantan Utara
**Purpose**: Updating Direktori Usaha - Sensus Ekonomi 2026
**Version**: 0.1.0
**Last Updated**: 9 Desember 2025

---

Made with ❤️ for Sensus Ekonomi 2026
