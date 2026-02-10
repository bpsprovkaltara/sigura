# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

SIGURA (Sistem Geotagging Usaha) is an offline-first Progressive Web App for geotagging businesses in Kalimantan Utara, Indonesia. Built for field enumerators conducting business surveys with limited connectivity.

## Commands

### Development
```bash
bun run dev              # Start dev server (port 3000)
bun run dev:https        # Dev with HTTPS proxy (port 3001) - needed for camera/geolocation
bun run build            # Build for production (runs prisma generate first)
bun run build:node       # Build using Node.js (fallback)
bun run start            # Start production server
bun run lint             # Run ESLint
```

### Database
```bash
bun run db:push          # Push schema changes to database
bun run db:seed          # Seed the database
bun run db:studio        # Open Prisma Studio
```

### Testing & Debugging
```bash
bun run test:db          # Test database connection
bun run test:sls         # Test SLS auto-detection
bun run test:sync        # Test sync status
bun run test:crud        # Test CRUD operations
bun run test:delete-e2e  # Test delete end-to-end
bun run test:delete-api  # Test delete API
```

### Utilities
```bash
bun run create:admin         # Create admin user
bun run import:sls           # Import SLS boundary data (3,155 polygons)
bun run create:offline-data  # Create test offline data
bun run simulate:sync        # Simulate sync process
bun run fix:serverids        # Fix synced server IDs
bun run seed:bps-users       # Seed BPS users
```

## Architecture

### Performance-Optimized Stack (100+ Concurrent Users)
- **Connection Pooling**: Prisma (30 connections) → PgBouncer (transaction pooling) → PostgreSQL (200 max)
- **Rate Limiting**: Redis-backed (10 req/min per IP), with in-memory fallback
- **Native bcrypt**: Non-blocking password hashing via worker threads
- **Static imports**: No dynamic imports in hot paths

### Dual Storage Pattern
- **Dexie (IndexedDB)**: Client-side storage in `src/lib/db.ts`. Used for offline data capture. Business records stored with `isSynced` flag.
- **Prisma (PostgreSQL)**: Server-side storage. Schema in `prisma/schema.prisma`. Used when online.
- **Sync flow**: `src/lib/sync.ts` handles uploading unsynced records, including photo upload via `/api/upload`, then marks local records as synced.

### Key Data Flow
1. User captures business data offline → stored in IndexedDB with `isSynced: false`
2. Photos stored as base64 in `photo` field locally
3. On sync: photos uploaded first → URL stored in `photoUrl` → business data sent to API → local `photo` blob cleared

### State Management
- **Zustand**: `src/store/useMapStore.ts` for map state (current location, selected business, businesses list)
- **Dexie React Hooks**: `useLiveQuery` for reactive IndexedDB queries

### Authentication
- NextAuth with credentials provider (`src/lib/auth.ts`)
- Roles: ADMIN, ENUMERATOR, SUPERVISOR
- Demo mode available via `DEMO_MODE=true` env var (uses mock data)

### Map Component
Main map in `src/components/map/Map.tsx` using MapLibre GL:
- SLS (Satuan Lingkungan Setempat) boundary overlays from `/api/sls-boundaries`
- Business markers with popups
- GPS tracking for user location

### API Routes
Located in `src/app/api/`:
- `/api/businesses` - CRUD for businesses
- `/api/upload` - Photo upload
- `/api/detect-sls` - Auto-detect SLS code from coordinates
- `/api/sls-boundaries` - GeoJSON boundaries

### Types
Central type definitions in `src/types/index.ts`. Separate Dexie types in `src/lib/db.ts`.

### Business Model
Key fields (updated with KBLI 2025):
- `category` - KBLI Category (A-U enum)
- `kbli` - 5-digit KBLI code (optional)
- `businessActivity` - Kegiatan Usaha (required)
- `products` - Produk Utama (required)
- `commercialName` - Nama Komersial (required)
- `ownerName` - Nama Pemilik (required in DB, optional in form)
- Contact fields: `phone`, `whatsapp`, `email`, `website` (all optional)
- `yearEstablished` - Tahun Berdiri (optional)
- `nib` - Nomor Induk Berusaha (optional)
- `status` - Business status enum
- Location: `latitude`, `longitude`, `accuracy`, `slsCode`
- Photos: `photoUrl` (server), `photoBlob` (local)

## Key Patterns

- **Runtime**: Bun is primary runtime (faster startup ~85ms), Node.js for build compatibility
- **Path alias**: `@/*` maps to `./src/*`
- **UI components**: shadcn/ui in `src/components/ui/`
- **Forms**: react-hook-form with zod validation
- **Notifications**: Toast via sonner
- **Styling**: Tailwind CSS v4 with PostCSS
- **Icons**: lucide-react
- **Theming**: next-themes for dark mode support

## Deployment

### Docker Deployment (Production)

**Quick Deploy:**
```bash
./deploy.sh              # Full deployment with checks and backup
./scripts/quick-deploy.sh # Quick Docker setup (development)
```

**Troubleshooting:**
```bash
./quick-fix.sh           # Fix DATABASE_URL issues
./debug-db.sh            # Database diagnostics
./rollback.sh            # Rollback to previous version
```

**Key Files:**
- `Dockerfile` - Multi-stage build (Bun deps → Node build → Bun runtime)
- `docker-compose.yml` - Services configuration
- `deploy.sh` - Production deployment with backup & verification
- `scripts/docker-entrypoint.sh` - Container entrypoint with DB checks
- `scripts/quick-deploy.sh` - Quick Docker setup script
- `scripts/setup-runner.sh` - Setup GitHub Actions runner

**Docker Build:**
- Uses BuildKit for caching (`DOCKER_BUILDKIT=1`)
- Hybrid approach: Bun for deps & runtime, Node.js for build
- Multi-platform support: amd64, arm64
- Image size: ~370MB
- Startup time: ~85ms (with Bun)
- Health checks with retry mechanism

**Database Setup:**
The entrypoint script automatically:
- Waits for PostgreSQL (with retries)
- Runs `prisma generate`
- Pushes schema changes (`prisma db push`)
- Seeds initial data if needed

### Environment Variables

**Required for production:**
- `DATABASE_URL` - PostgreSQL connection string via PgBouncer (e.g., `postgresql://user:pass@pgbouncer:5432/dbname`)
- `DATABASE_CONNECTION_LIMIT` - Prisma connection pool size (default: 30)
- `DATABASE_POOL_TIMEOUT` - Connection timeout in seconds (default: 20)
- `REDIS_URL` - Redis connection string for rate limiting (e.g., `redis://redis:6379`)
- `NEXTAUTH_URL` - Application URL (e.g., `https://sigura.example.com`)
- `NEXTAUTH_SECRET` - Secret for JWT signing (generate with `scripts/generate-secret.sh`)
- `DEMO_MODE` - Set to `"false"` for production, `"true"` for demo mode

**Optional:**
- `NODE_ENV` - Environment mode (`development`, `production`)
- `PORT` - Server port (default: 3000)
- `UPSTASH_REDIS_REST_URL` - Upstash Redis URL (alternative to REDIS_URL for managed Redis)
- `UPSTASH_REDIS_REST_TOKEN` - Upstash Redis token

## Tech Stack

**Frontend:**
- Next.js 16 (App Router)
- React 19
- TypeScript 5
- Tailwind CSS 4
- MapLibre GL JS - Interactive maps
- Dexie.js - IndexedDB wrapper for offline storage
- Zustand - State management
- React Hook Form + Zod - Form validation

**Backend:**
- Bun - JavaScript runtime (development & production)
- Node.js - Build compatibility
- NextAuth.js - Authentication
- Prisma ORM - Database toolkit
- PostgreSQL 14+ - Primary database

**PWA:**
- next-pwa - Service worker generation
- Workbox - Offline caching strategies
- Web APIs: Camera, Geolocation, IndexedDB

**UI Components:**
- shadcn/ui - Component library
- Radix UI - Accessible primitives
- Lucide React - Icons
- Sonner - Toast notifications
- next-themes - Dark mode

**Geospatial:**
- Turf.js - Point-in-polygon detection
- GeoJSON - Boundary data format
- MapLibre GL - Map rendering

## Documentation

For detailed documentation, see:
- **[DEPLOY.md](DEPLOY.md)** - Deployment guide (Docker)
- **[DEPLOY_MANUAL.md](DEPLOY_MANUAL.md)** - Deployment guide (Manual, tanpa Docker)
- **[DEPLOY_QUICKREF.md](DEPLOY_QUICKREF.md)** - Quick reference
- **[PERFORMANCE.md](PERFORMANCE.md)** - Performance optimization for 100+ concurrent users
- **[MIGRATION_GUIDE.md](MIGRATION_GUIDE.md)** - Migration guide to performance-optimized architecture
- **[SCRIPTS.md](SCRIPTS.md)** - All scripts documentation
- **[TROUBLESHOOT.md](TROUBLESHOOT.md)** - Troubleshooting guide
- **[README.md](README.md)** - Project overview
- **[docs/](docs/)** - Comprehensive documentation folder
