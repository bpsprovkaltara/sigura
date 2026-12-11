# SIGURA architecture

## Principles

SIGURA serves web and GIS from one Next.js application backed by PostgreSQL/PostGIS. The separate NestJS GIS service was retired in #71. Migration toward framework-free core is partial and does not imply every legacy module has moved.

| Layer | Dependency direction |
|---|---|
| `src/core` | Entities, repository ports, use cases and AppError, independent of Next/React/Prisma |
| `src/application/composition` | Assembles core use cases and adapters |
| `src/infrastructure` | Persistence, auth and import adapters depend on core |
| `src/app` and target presentation | Auth, validation, rendering and HTTP mapping use composition |

## Tech stack

Next 16.3.3, React 19.2.8, Prisma 5.22.0, TypeScript 5.9.3, Vitest 4.1.8, and Bun 1.3.14 (package manager and runtime) are recorded in `bun.lock` and manifests. PostgreSQL/PostGIS stores JSONB and geometry, Redis supports cache/rate limiting, and Dexie stores the browser outbox.

## System context

```mermaid
flowchart LR
  Admin[Admin / reviewer] --> Web[Next.js: activities, forms, review, GIS]
  Enumerator[Enumerator PWA / online public] --> Web
  Web --> DB[(PostgreSQL / PostGIS)]
  Web --> Redis
```

Enumerators and reviewers use sessions; public submission has its own anonymous online boundary.

## Structure and layers

- `src/app` contains admin, field and public pages, HTTP routes, login and maps.
- `src/core` contains area/Wilkerstat contracts, entities, repository ports and use cases; `src/application/composition` assembles them and GIS access policies.
- `src/infrastructure/database/repositories/spatial` contains PostGIS adapters, including Wilkerstat, area detection, submission points and attachments. Parameterized non-spatial SQL may live in other repository adapters when Prisma is insufficient; SQL never belongs in pages, components, controllers or business modules.
- `src/interface-adapters/http` maps domain errors to responses; `src/shared/contracts/gis` holds area endpoint contracts and parsers.
- `src/modules`, `src/components`, `src/hooks` and `src/lib` contain active legacy UI and feature code; presentation is still a target, not the principal UI directory.
- `prisma`, `scripts`, `tests/architecture` and `tests/contracts` hold schema, operations and contract checks.

### Domain patterns

Use the existing pattern for the domain. Every domain below uses Next composition.

| Domain | Entry and persistence |
|---|---|
| Area reads | Static Next routes `src/app/api/gis/areas*` use `areas()` and `PrismaAreaRepository` |
| Wilkerstat version lifecycle (list, create, readiness, cancel, release, rollback) | `GET /api/gis/versions` and `src/app/api/gis/wilkerstat/versions/**` use `wilkerstat()` and `PrismaWilkerstatRepository` on the GIS pool; release takes an advisory lock |
| Wilkerstat master import (upload, rows, batches, source download) | `src/app/api/gis/wilkerstat/versions/[code]/masters/**` and `src/app/api/gis/wilkerstat/batches/[batchId]/files/[fileId]` use `wilkerstat()`; XLSX parsing lives in infrastructure; bodies over 20 MB are rejected before `formData()`; the file hash marks batches already applied |
| Wilkerstat polygon import | POST/GET `/api/gis/wilkerstat/versions/:code/polygon/:kabCode` and GET `.../preview` use `wilkerstat()`; ADMIN multipart is capped at 20 MB per request |
| Projects | Next actions and activity pages use `projects()` and `PrismaProjectRepository` |
| Forms, versions and assignments | Next actions and builder/assignment/field pages use `forms()` and `PrismaFormRepository` |
| Submission review and query | Next actions, pages and export use `submissions()` and `PrismaSubmissionRepository` |
| Submit and sync | `/api/submissions` and `/api/submissions/sync` use `createWithStatusLog` in one transaction with spatial adapter |
| Users | Admin routes and NextAuth use `users()` and `PrismaUserRepository`; registration is retired with 410 |
| Export, search and field pages | `projects()`, `submissions()` and `forms().forEnumerator()` |
| Thematic reads (dataset list, template, rows, dataset and master choropleth) | `src/app/api/gis/thematic/**` uses `thematic()` and `PrismaThematicRepository` on the GIS pool; XLSX rendering lives in `src/infrastructure/import/thematic` |
| Thematic mutations and dry-run | `POST /api/gis/thematic/import`, `POST .../import/[id]/commit` and `PATCH`/`DELETE .../datasets/[id]` use `thematic()`; the dry-run is an in-memory Map per process with a 30-minute TTL |

Dataset listing uses the use case `src/core/use-cases/thematic/list-datasets`. Thematic and Wilkerstat share a Prisma pool of up to five connections that prefers `DIRECT_DATABASE_URL` and falls back to `DATABASE_URL`.

Live composition entries include `areas()`, `thematic()`, `wilkerstat()`, `projects()`, `forms()`, `submissions()`, `users()`, `currentActor()`, `currentActorOrNull()` and `requireGisSession()`. Projects demonstrate the migration pattern: aggregate entity/port and actor-authorized use cases in core, Prisma repository in infrastructure, composition entry, boundary validation and error mapping. Test use cases with fake ports, actions with mocked composition and adapters on disposable databases.

Submit/sync use a `SubmitResult` union (`status`, `code`, `retryable`, `details`) rather than `AppError`; offline replay relies on that contract.

## Request flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next route / action
  participant C as Composition / use case
  participant D as PostgreSQL / PostGIS
  B->>N: Session and query or submission
  N->>N: Authenticate, validate and scope
  N->>C: Domain operation with actor / pinned version
  C->>D: Parameterized adapter / transaction
  D-->>C: Data and geometry
  C-->>N: Result or domain error
  N-->>B: HTTP response / revalidation
```

GIS routes are served from `src/app/api/gis/`. The browser takes its URLs from `src/lib/gis-client.ts`. Handlers check the session and role before parsing uploads or JSON. Public submissions and enumerator sync validate answers against the pinned `FormVersion`; server assigns metadata, geometry and status. Review and activity operations also use Server Actions.

## Security model

NextAuth uses HTTP-only cookies. Internal GIS reads require an ADMIN, SUPERVISOR or ENUMERATOR actor. Thematic reads use `requireGisSession()` (401 without a valid session or configured secret); area reads use `currentActor()`. Thematic mutations and Wilkerstat master and polygon routes use `requireGisAdmin()` (403 for non-admins) before reading uploads or JSON. No HTTP route accepts API keys; the `ApiClient` table remains in the schema unused. Project membership defines project RBAC and assignment binds user, form and area. See [agent invariants](../AGENTS.md#invariants-and-flows).

## External integrations

Redis, PostgreSQL, uploads and browser cache have separate boundaries. Release readiness rejects the absence of an ACTIVE Wilkerstat version with areas.

## Lint contract

`eslint.config.mjs` enforces import boundaries, including dynamic imports: app and presentation do not access infrastructure directly, Server Actions do not import Prisma, and infrastructure does not depend on application, app, presentation, modules, components or auth. Composition injects `authOptions` and actors. `eslint.legacy-allowlist.mjs` has empty lists and zero maximums; new exceptions fail lint and architecture tests. The normal file limit is 600 lines except generated/UI components. See `tests/architecture`.

## Design decisions

- Version pinning keeps historic responses readable and valid against their original schemas.
- Operational area snapshots are distinct from import registry batches for release auditability.
- Raw SQL supports unsupported Prisma geometry, GIST indexes and spatial transactions.
- GIS moved into the Next app (#54–#60) so one process, one auth model and one composition root serve every route.
- Per-user outbox and client UUIDs protect replays across session changes.

No immutable ADR exists in this revision. Future decisions follow the workspace ADR convention.

## Exceptions

V1 routes remain HTTP 410 tombstones. Preserve untracked source and specifications as work in progress. The GIS build refers to missing migration files; see [operations](operations.md#build-and-image). Documentation changes do not imply the runtime issue or refactor is complete.
