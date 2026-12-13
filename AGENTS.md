# SIGURA agent guide

## Project identity

SIGURA collects geospatial survey submissions through Next.js route handlers and server actions backed by Prisma and PostgreSQL/PostGIS.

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

See `docs/development.md` and `docs/testing.md` for GIS routes, integration tests and database scripts. `db:push` is for a deliberately selected development database only; production uses controlled migrations. The V1 retirement script is read-only without flags; its destructive apply mode requires an authorized operator, maintenance window, validated backup and restore test, and must not run in agent or CI workflows.

## Source of truth

The working tree, manifests, lockfile, schema/migrations, implementation and tests precede documentation and historical designs. Check Docker and CI for operational behavior.

## Structure / Layers

See `docs/architecture.md` and [domain patterns](docs/architecture.md#domain-patterns): app/presentation → application/composition → core; infrastructure depends on core. Keep core independent of frameworks and storage. No new dependency exceptions; web spatial SQL belongs in `src/infrastructure/database/repositories/spatial/`.

## Invariants and flows

- Preserve `Project → Form → FormVersion → Submission`: publication creates an immutable version. Every submission pins its original version, and validation, review, dashboards, exports and maps use that snapshot; never edit, delete or retarget a published version.
- `ProjectMember` defines project RBAC; `Assignment` binds enumerator, form and area. Never substitute client slugs, global roles, or latest-version lookups.
- Wilkerstat and areas are versioned. Operational snapshots and import registry/batches differ: reimports create a batch and supersede the old one. Queries, cascades and geometry must use the correct version.
- Server, not `Submission.data`, establishes authoritative project, user, status, version and geometry. PostGIS, unique constraints and GIST indexes are runtime contracts. Parameterize SQL; unsafe DDL/tooling requires controlled input and special review.
- Deployment readiness must fail closed unless an ACTIVE `WilkerstatVersion` has areas. Import approved master data; never invent fallback areas or restore retired V1 models, routes, offline storage, sync pipelines or spatial fallbacks.
- Offline outbox rows require `ownerUserId`, `formVersionId`, and UUID `clientSubmissionId`. Sync only the active user's rows. Server idempotency uses `(submittedById, clientSubmissionId)`; identical replay returns the same submission and a different pinned version is a non-retryable conflict. Keep network/5xx pending; classify 4xx. Block and allow export of legacy rows missing identity. Preserve immutable form and area caches for offline cold relaunch.

## Security

Validate boundary input and enforce session plus project, form and assignment authorization. Use the GIS access policies for internal reads and require ADMIN for privileged operations. Keep secrets and sensitive data out of client bundles and logs. Rate-limit public endpoints. Bound request bodies, uploads, filenames, archive entries, coordinates, geometries and content types. Public, enumerator and admin requests have separate trust boundaries.

## How to work

Follow the workspace rules in `../../WORKFLOW.md` when available. For linked worktrees, resolve the workspace from the main checkout using `git rev-parse --path-format=absolute --git-common-dir`. A standalone clone needs only this repository.

Preserve concurrent work and validate claims against the working tree. For bugs and features, reproduce with a failing test before the minimal implementation; do not change tests to conceal a defect. Preserve caller-owned data immutability, report failures and skipped checks, and consult version-matched official documentation for library-sensitive behavior. Route browser GIS HTTP requests through `src/lib/gis-client.ts` and the existing Next.js handlers and composition modules.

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
