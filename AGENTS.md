# SIGURA agent guide

## Project identity

SIGURA collects geospatial survey submissions through one Next.js application, GIS routes included, backed by Prisma and PostgreSQL/PostGIS.

## Stack

See `docs/architecture.md` and the package manifests and lockfile for versions.

## Commands

```sh
bun install --frozen-lockfile
bun run dev
bun run lint
bun run type-check
bun run test
bun run test:coverage
bun run build
```

See `docs/development.md` and `docs/testing.md` for integration and database scripts. `db:push` is for a deliberately selected development database only; production uses controlled migrations. The V1 retirement script is read-only without flags; its destructive apply mode requires an authorized operator, maintenance window, validated backup and restore test, and must not run in agent or CI workflows.

## Source of truth

The working tree, manifests, lockfile, schema/migrations, implementation and tests precede documentation and historical designs. Check Docker and CI for operational behavior.

## Structure / Layers

See `docs/architecture.md`: app/presentation → application/composition → core; infrastructure depends on core. Keep core independent of frameworks and storage. No new dependency exceptions; web spatial SQL belongs in `src/infrastructure/database/repositories/spatial/`, and GIS HTTP lives in `src/app/api/gis/` with browser URLs in `src/lib/gis-client.ts`; follow the [domain patterns](docs/architecture.md#domain-patterns).

## Invariants and flows

- Preserve `Project → Form → FormVersion → Submission`: publication creates an immutable version. Every submission pins its original version, and validation, review, dashboards, exports and maps use that snapshot; never edit, delete or retarget a published version.
- `ProjectMember` defines project RBAC; `Assignment` binds enumerator, form and area. Never substitute client slugs, global roles, or latest-version lookups.
- Wilkerstat and areas are versioned. Operational snapshots and import registry/batches differ: reimports create a batch and supersede the old one. Queries, cascades and geometry must use the correct version.
- Server, not `Submission.data`, establishes authoritative project, user, status, version and geometry. PostGIS, unique constraints and GIST indexes are runtime contracts. Parameterize SQL; unsafe DDL/tooling requires controlled input and special review.
- Deployment readiness must fail closed unless an ACTIVE `WilkerstatVersion` has areas. Import approved master data; never invent fallback areas or restore retired V1 models, routes, offline storage, sync pipelines or spatial fallbacks.
- Offline outbox rows require `ownerUserId`, `formVersionId`, and UUID `clientSubmissionId`. Sync only the active user's rows. Server idempotency uses `(submittedById, clientSubmissionId)`; identical replay returns the same submission and a different pinned version is a non-retryable conflict. Keep network/5xx pending; classify 4xx. Block and allow export of legacy rows missing identity. Preserve immutable form and area caches for offline cold relaunch.

## Security

Validate boundary input and enforce session plus project/form/assignment authorization in Next. GIS routes check the session first: reads need an internal actor, mutations and Wilkerstat imports need ADMIN via `requireGisAdmin()`. Empty secrets fail closed. Never expose secrets or sensitive data in logs. Rate-limit public endpoints and bound request bodies, uploads, filenames, archive entries, coordinates, geometries and content types. Public, enumerator, admin and GIS consumers have separate trust boundaries. Never expose `GIS_API_KEY` to browser bundles or connect browser clients directly to GIS; use the server proxy. Nest controllers, guards, pipes and `class-validator` belong only in the GIS service, not Next routes, actions or components.

## How to work

If `../../WORKFLOW.md` exists, this repo lives in the owner's workspace: read and follow the relevant workspace rules as an addition. If it does not exist, the instructions in this repo are enough; the absence of workspace docs or tools is not a blocker to developing the project. Preserve concurrent work and validate claims against the working tree. For bugs and features reproduce with a failing test before the minimal implementation; do not change tests to conceal a defect. Preserve caller-owned data immutability, report failures and skipped checks, and consult version-matched official documentation for library-sensitive behavior. Keep Nest controllers and validation in the GIS service, not Next `src/`.

## Verification

| Change | Minimum |
|---|---|
| Documentation | Verify claims, links, headings and `git diff --check` |
| Web logic | Focused tests, lint and typecheck |
| Form/submission | Version pinning, validation, authorization and idempotent replay tests |
| Offline | Per-user ownership, blocked legacy rows, retries and cold relaunch |
| Schema/PostGIS | SQL review, client generation, disposable database, constraints and rollback |
| GIS boundaries | Relevant unit/integration tests, authentication, rate and upload limits |
| Critical UI | Appropriate headless browser smoke for roles and affected flows |

Integration tests require disposable `TEST_DATABASE_URL` and `TEST_DATABASE_DISPOSABLE=1`; do not use shared or production databases. Coverage for changed code targets 80%; do not claim a global gate without evidence.

## Definition of Done

Preserve invariants and other work, verify proportionally, document actual results and resolve review notes. Do not run destructive reset/clean commands, discard unrelated work, replace migrations or data, perform destructive production schema sync, or expose credentials. Commit, publish, deploy or mutate shared resources only with explicit authorization.

## References

`README.md`, `DESIGN.md`, `PRODUCT.md`, `docs/architecture.md`, `docs/api.md`, `docs/database.md`, `docs/development.md`, `docs/operations.md`, `docs/testing.md`, `docs/agents/`, `docs/setup/`.
