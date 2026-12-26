# SIGURA architecture

## Principles

Next.js serves both the web interface and GIS endpoints. Application composition connects the domain to infrastructure. Some legacy modules still access older adapters.

| Layer | Dependency direction |
|---|---|
| `src/core` | Entities, repository ports, use cases and AppError, independent of Next/React/Prisma |
| `src/application/composition` | Assembles core use cases and adapters |
| `src/infrastructure` | Persistence, auth and import adapters depend on core |
| `src/app` and target presentation | Auth, validation, rendering and HTTP mapping use composition |

## Tech stack

Next 16.5.0, React 19.2.8, Prisma 5.22.0, TypeScript 5.9.3, and Bun 1.4.5 (also the test runner, `bun test`) are recorded in `bun.lock` and manifests. PostgreSQL/PostGIS stores JSONB and geometry, Redis supports cache/rate limiting, and Dexie stores the browser outbox.

## System context

```mermaid
flowchart LR
  Admin[Admin / reviewer] --> Web[Next.js web]
  Enumerator[Enumerator PWA / online public] --> Web
  Web --> DB[(PostgreSQL / PostGIS)]
  Web --> Redis
  Web --> GIS[Next.js GIS routes]
  GIS --> Policy[Session and role checks]
  Policy --> UseCases[Composed use cases]
  UseCases --> DB
```

Enumerators and reviewers use sessions. Public submissions have separate form-mode, schema and rate-limit checks.

## Structure and layers

- `src/app` contains admin, field and public pages, HTTP routes, login and maps.
- `src/core` contains area/Wilkerstat contracts, entities, repository ports and use cases; `src/application/composition` assembles them and GIS access policies.
- `src/infrastructure/database/repositories/spatial` contains PostGIS adapters, including Wilkerstat, area detection, submission points and attachments. Parameterized non-spatial SQL may live in other repository adapters when Prisma is insufficient; SQL never belongs in pages, components, controllers or business modules.
- `src/interface-adapters/http` maps domain errors to responses; `src/shared/contracts/gis` holds area endpoint contracts and parsers.
- `src/modules`, `src/components`, `src/hooks` and `src/lib` contain active legacy UI and feature code; presentation is still a target, not the principal UI directory.
- `src/app/api/gis` contains HTTP handlers. `prisma`, `scripts`, `tests/architecture` and `tests/contracts` hold schema, operational tools and contract checks.

### Domain patterns

Use the existing domain pattern and keep HTTP concerns in route handlers.

| Domain | Entry and persistence |
|---|---|
| Area reads | Next.js handlers use area policies and the `areas()` composition entry |
| Wilkerstat changes and release | Privileged Next.js routes use `wilkerstat()` and a repository adapter |
| Projects | Next actions and activity pages use `projects()` and `PrismaProjectRepository` |
| Forms, versions and assignments | Next actions and builder/assignment/field pages use `forms()` and `PrismaFormRepository` |
| Submission review and query | Next actions, pages and export use `submissions()` and `PrismaSubmissionRepository` |
| Submit and sync | `/api/submissions` and `/api/submissions/sync` use `createWithStatusLog` in one transaction with spatial adapter |
| Users | Admin routes and NextAuth use `users()` and `PrismaUserRepository`; registration is retired with 410 |
| Export, search and field pages | `projects()`, `submissions()` and `forms().forEnumerator()` |
| Thematic | Next.js routes under `/api/gis/thematic`, `thematic()` composition and core use cases such as `src/core/use-cases/thematic/list-datasets.ts` |

Live composition entries include `areas()`, `projects()`, `forms()`, `submissions()`, `users()`, `currentActor()` and `currentActorOrNull()`. Projects demonstrate the migration pattern: aggregate entity/port and actor-authorized use cases in core, Prisma repository in infrastructure, composition entry, boundary validation and error mapping. Test use cases with fake ports, actions with mocked composition and adapters on disposable databases.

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

Browser GIS requests use `src/lib/gis-client.ts`, and Next.js resolves GIS paths directly under `src/app/api/gis`. Public submissions and enumerator sync validate answers against the pinned `FormVersion`; server assigns metadata, geometry and status. Review and activity operations also use Server Actions.

## Security model

NextAuth uses HTTP-only cookies. GIS reads need an authenticated actor. Wilkerstat administration and thematic mutations use `requireGisAdmin`. Project membership defines access to each project, and assignment binds a user, form and area. See [agent invariants](../AGENTS.md#invariants-and-flows).

## External integrations

Redis, PostgreSQL, photo storage (Garage or the uploads folder) and the browser cache have separate failure modes. Surface errors explicitly. Release readiness requires an ACTIVE Wilkerstat version with areas.

## Lint contract

`eslint.config.mjs` enforces import boundaries, including dynamic imports: app and presentation do not access infrastructure directly, Server Actions do not import Prisma, and infrastructure does not depend on application, app, presentation, modules, components or auth. Composition injects `authOptions` and actors. `eslint.legacy-allowlist.mjs` has empty lists and zero maximums; new exceptions fail lint and architecture tests. The normal file limit is 600 lines except generated/UI components. See `tests/architecture`.

## Design decisions

- Version pinning keeps historic responses readable and valid against their original schemas.
- Operational area snapshots are distinct from import registry batches for release auditability.
- Raw SQL supports unsupported Prisma geometry, GIST indexes and spatial transactions.
- GIS endpoints share the application session and database adapters.
- Per-user outbox and client UUIDs protect replays across session changes.

No immutable ADR exists in this revision. Future decisions follow the workspace ADR convention.

## Exceptions

Retired V1 handlers return HTTP 410. Preserve these responses when updating adjacent routes.
