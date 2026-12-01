# SIGURA — Spatial data collection

SIGURA is an internal BPS North Kalimantan platform for spatial data collection. Administrators publish versioned questionnaires, enumerators work offline through assigned PWA forms, public respondents submit online, and reviewers inspect submissions for dashboards, exports and thematic maps. The operator sets the deployment URL with `NEXTAUTH_URL`.

## Features

- JSON Schema/rjsf forms with conditional logic and immutable `FormVersion` snapshots.
- JSONB responses, PostGIS geometry, geotagged attachments and `StatusLog` audit records.
- Per-user Dexie outbox, form/area snapshots, idempotent replay and offline cold relaunch.
- Versioned Wilkerstat and Area registry, import, readiness and release.
- Projects, members, assignments, review, CSV/GeoJSON exports and maps.
- A separate NestJS GIS service for registry, polygons, areas and API-key consumers.

## Technology

Resolved versions are in [bun.lock](bun.lock); `package.json` and the Dockerfile specify Bun.

| Area | Version / contract |
|---|---|
| Runtime and packages | Bun 1.3.14 |
| Web | Next.js 16.3.3; React/React DOM 19.2.8 |
| GIS | NestJS 10 in `services/gis` |
| Persistence | Prisma/client 5.22.0; PostgreSQL and PostGIS |
| Language and testing | TypeScript 5.9.3; Vitest 4.1.8 |
| UI | Tailwind CSS 4.3.3, shadcn/Radix, Figtree and MapLibre GL 5 |
| Forms and state | rjsf 6/AJV 8, Zod, React Hook Form, TanStack Query 5 and Zustand |
| Auth and offline | NextAuth 4, bcrypt, Dexie 4, next-pwa and ioredis |

## Quick start

Prepare local PostgreSQL/PostGIS and Redis. These steps target a deliberately selected new development database only.

```sh
bun install --frozen-lockfile
cp .env.production.example .env
```

Set local `DATABASE_URL` and `REDIS_URL`, `NEXTAUTH_URL=http://localhost:3000`, a `NEXTAUTH_SECRET` from `openssl rand -base64 32`, and `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME`. Local `GIS_URL` defaults to `http://localhost:4000`. Example values are not production credentials.

```sh
bun --bun prisma generate
bun run db:push
bun run setup:postgis
bun run create:admin
bun run dev:all
```

Web runs at <http://localhost:3000> and GIS at <http://localhost:4000>; `bun run dev` and `bun run dev:gis` start them separately. Real area master data must be imported and released through GIS before area-scoped collection is ready; setup does not synthesize areas. See [development](docs/development.md) for all scripts and tests, and [HTTPS setup](docs/setup/https-setup.md) for local HTTPS. The PWA service worker is disabled in development, so outbox tests do not replace production-PWA smoke testing.

## Deployment

[Operations](docs/operations.md) describes Compose, self-hosted deployment, direct migration connections, backups, rollback, area readiness and V1 retirement. The web entrypoint uses `prisma db execute`, not `db:push`; GIS does not run migrations. Deployment readiness fails closed without an ACTIVE area version with Area rows.

## Contributing

Read [AGENTS](AGENTS.md) and [development](docs/development.md). Preserve form/area version pinning, user-isolated outboxes, project RBAC and session/API-key trust boundaries. Run checks proportionate to the change and explicitly verify affected browser flows.

## Security

Do not commit or log secrets, cookies, tokens, passwords, API keys or sensitive data. Validate boundary input and authorize each project, form and assignment after authentication. The browser uses a session; only the server adds `GIS_API_KEY`. Spatial SQL is parameterized in designated adapters. Security reporting contact: operator fills this in — not set yet.

## Documentation

| Document | Purpose |
|---|---|
| [AGENTS.md](AGENTS.md), [CLAUDE.md](CLAUDE.md) | Agent rules, invariants and verification |
| [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) | Product facts and visual tokens |
| [Architecture](docs/architecture.md), [API](docs/api.md), [database](docs/database.md) | Boundaries, contracts, schema and migrations |
| [Operations](docs/operations.md), [development](docs/development.md), [testing](docs/testing.md) | Deployment, local setup and test databases |
| [HTTPS](docs/setup/https-setup.md), [PWA icons](docs/setup/pwa-icons-guide.md) | Local certificates and manifest assets |
| [GIS README](services/gis/README.md), [Nginx README](nginx/README.md) | Service package and optional reverse proxy |
| [Agent docs](docs/agents/) | Tracker, labels and domain documentation |

Session artifacts are not committed. Uncommitted changes are not a deployed runtime contract. No ADR is maintained in this revision.
