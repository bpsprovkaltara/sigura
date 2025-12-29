# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

SIGURA (Sistem Geotagging Usaha) is an offline-first Progressive Web App for geotagging businesses in Kalimantan Utara, Indonesia. Built for field enumerators conducting business surveys with limited connectivity.

## Commands

```bash
bun run dev          # Start development server (port 3000)
bun run dev:https    # Dev with HTTPS proxy (port 3001) - needed for camera/geolocation
bun run build        # Build for production (runs prisma generate first)
bun run lint         # Run ESLint

# Database
bun run db:push      # Push schema changes to database
bun run db:seed      # Seed the database
bun run db:studio    # Open Prisma Studio

# Utilities
bun run create:admin # Create admin user
bun run import:sls   # Import SLS boundary data
```

## Architecture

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

## Key Patterns

- Path alias `@/*` maps to `./src/*`
- UI components from shadcn/ui in `src/components/ui/`
- Forms use react-hook-form with zod validation
- Toast notifications via sonner

## Deployment

### Docker Deployment (Production)

**One-command deploy:**
```bash
./deploy.sh
```

**Manual deployment:**
See `DEPLOY.md` for detailed instructions or `DEPLOY_QUICKREF.md` for quick reference.

**Key files:**
- `Dockerfile` - Multi-stage build (Bun deps → Node build → Bun runtime)
- `docker-compose.yml` - Services configuration
- `deploy.sh` - Automated deployment script with DB migration
- `rollback.sh` - Rollback script for disaster recovery
- `prisma/migrations/migrate_to_kbli_category.sql` - Database migration

**Docker Build:**
- Uses BuildKit for caching (`DOCKER_BUILDKIT=1`)
- Hybrid approach: Bun for dependencies & runtime, Node.js for stable build
- Image size: ~370MB
- Startup time: ~85ms (with Bun)

**Database Migration:**
Always run migration before deploying code changes that modify schema:
```bash
docker cp prisma/migrations/migrate_to_kbli_category.sql sigura-db:/tmp/
docker exec sigura-db psql -U sigura -d sigura_production -f /tmp/migrate_to_kbli_category.sql
```

### Environment Variables

Required for production:
- `DATABASE_URL` - PostgreSQL connection string
- `NEXTAUTH_URL` - Application URL
- `NEXTAUTH_SECRET` - Secret for JWT signing
- `DEMO_MODE` - Set to "false" for production
