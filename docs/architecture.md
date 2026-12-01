# SIGURA architecture

## Principles

SIGURA separates the Next.js web process from the NestJS GIS service; they share a database. Migration toward framework-free core is partial and does not imply every legacy module has moved.

| Layer | Dependency direction |
|---|---|
| `src/core` | Entities, repository ports, use cases and AppError, independent of Next/React/Prisma |
| `src/application/composition` | Assembles core use cases and adapters |
| `src/infrastructure` | Persistence, auth and import adapters depend on core |
| `src/app` and target presentation | Auth, validation, rendering and HTTP mapping use composition |

## Tech stack

Next 16.3.3, React 19.2.8, Prisma 5.22.0, TypeScript 5.9.3, Vitest 4.1.8, Bun 1.3.14 and NestJS 10 are recorded in `bun.lock` and manifests. PostgreSQL/PostGIS stores JSONB and geometry, Redis supports cache/rate limiting, and Dexie stores the browser outbox.

## System context

```mermaid
flowchart LR
  Admin[Admin / reviewer] --> Web[Next.js web]
  Enumerator[Enumerator PWA / online public] --> Web
  Web --> DB[(PostgreSQL / PostGIS)]
  Web --> Redis
  Web --> Proxy[Server GIS proxy]
  Proxy --> GIS[NestJS GIS :4000]
  Consumer[External API-key consumer] --> GIS
  GIS --> DB
```

GIS keys remain server-side. Enumerators and reviewers use sessions; public submission has its own anonymous online boundary.

## Structure and layers

- `src/app` contains admin, field and public pages, HTTP routes, login and maps.
- `src/core` contains area/Wilkerstat contracts, entities, repository ports and use cases; `src/application/composition` assembles them and GIS access policies.
- `src/infrastructure/database/repositories/spatial` contains PostGIS adapters, including Wilkerstat, area detection, submission points and attachments. Parameterized non-spatial SQL may live in other repository adapters when Prisma is insufficient; SQL never belongs in pages, components, controllers or business modules.
- `src/interface-adapters/http` maps domain errors to responses; `src/shared/contracts/gis` holds area endpoint contracts and parsers.
- `src/modules`, `src/components`, `src/hooks` and `src/lib` contain active legacy UI and feature code; presentation is still a target, not the principal UI directory.
- `services/gis/src` contains Nest modules, controllers, auth and Prisma; `prisma`, `scripts`, `tests/architecture` and `tests/contracts` hold schema, operations and contract checks.

### Domain patterns

Use the existing pattern for the domain; do not create Nest modules for Next features.

| Domain | Entry and persistence |
|---|---|
| Area reads | Static Next routes and Nest `AreasController` use the shared area use cases and `PrismaAreaRepository` |
| Wilkerstat changes and release | Nest via GIS proxy and `PrismaWilkerstatRepository` |
| Projects | Next actions and activity pages use `projects()` and `PrismaProjectRepository` |
| Forms, versions and assignments | Next actions and builder/assignment/field pages use `forms()` and `PrismaFormRepository` |
| Submission review and query | Next actions, pages and export use `submissions()` and `PrismaSubmissionRepository` |
| Submit and sync | `/api/submissions` and `/api/submissions/sync` use `createWithStatusLog` in one transaction with spatial adapter |
| Users | Admin routes and NextAuth use `users()` and `PrismaUserRepository`; registration is retired with 410 |
| Export, search and field pages | `projects()`, `submissions()` and `forms().forEnumerator()` |
| Thematic | Nest `ThematicService`; dataset listing delegates to core, while import, commit, choropleth and map dry-run remain in service |

Live composition entries include `areas()`, `projects()`, `forms()`, `submissions()`, `users()`, `currentActor()` and `currentActorOrNull()`; Wilkerstat HTTP is in Nest, not a `wilkerstat()` web entry. Projects demonstrate the migration pattern: aggregate entity/port and actor-authorized use cases in core, Prisma repository in infrastructure, composition entry, boundary validation and error mapping. Test use cases with fake ports, actions with mocked composition and adapters on disposable databases.

Submit/sync use a `SubmitResult` union (`status`, `code`, `retryable`, `details`) rather than `AppError`; offline replay relies on that contract. Browser code must never hold `GIS_API_KEY`; the server proxy supplies session Bearer and optional API key. GIS JWT and API-key guards do not fall back to one another.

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

The three static area routes (`/api/gis/areas`, `/list`, `/geojson`) call composition directly. Other GIS paths are rewritten after file matching to `/api/gis-proxy/[...path]`, which forwards session Bearer and optional server API key to Nest. Nest has no global prefix. Public submissions and enumerator sync validate answers against the pinned `FormVersion`; server assigns metadata, geometry and status. Review and activity operations also use Server Actions.

## Security model

NextAuth uses HTTP-only cookies. Internal GIS reads require an ADMIN, SUPERVISOR or ENUMERATOR actor; Nest GIS mutations require an ADMIN JWT. `ApiKeyGuard` matches SHA-256 `X-API-Key` against an active `ApiClient`; guards are independent. Project membership defines project RBAC and assignment binds user, form and area. See [agent invariants](../AGENTS.md#invariants-and-flows).

## External integrations

GIS, Redis, PostgreSQL, uploads and browser cache have separate boundaries. The proxy preserves upstream status, content type and cache control. It has no dedicated network-failure mapping; do not treat upstream failure as successful empty data. Release readiness rejects the absence of an ACTIVE Wilkerstat version with areas.

## Lint contract

`eslint.config.mjs` enforces import boundaries, including dynamic imports: app and presentation do not access infrastructure directly, Server Actions do not import Prisma, and infrastructure does not depend on application, app, presentation, modules, components or auth. Composition injects `authOptions` and actors. `eslint.legacy-allowlist.mjs` has empty lists and zero maximums; new exceptions fail lint and architecture tests. The normal file limit is 600 lines except generated/UI components. See `tests/architecture`.

## Design decisions

- Version pinning keeps historic responses readable and valid against their original schemas.
- Operational area snapshots are distinct from import registry batches for release auditability.
- Raw SQL supports unsupported Prisma geometry, GIST indexes and spatial transactions.
- GIS remains a separate process while the web refactor proceeds.
- Per-user outbox and client UUIDs protect replays across session changes.

No immutable ADR exists in this revision. Future decisions follow the workspace ADR convention.

## Exceptions

V1 routes remain HTTP 410 tombstones. Preserve untracked source and specifications as work in progress. The GIS build refers to missing migration files; see [operations](operations.md#build-and-image). Documentation changes do not imply the runtime issue or refactor is complete.
