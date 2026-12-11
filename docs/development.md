# SIGURA development

## Prerequisites

Install Bun 1.3.14 or later, PostgreSQL with PostGIS and Redis. `packageManager` and `engines` in `package.json` specify Bun; `bun.lock` records dependencies.

## Local setup

```sh
bun install --frozen-lockfile
cp .env.production.example .env
```

Prepare a local PostGIS development database. For example on macOS:

```sh
brew install postgresql@16 postgis
brew services start postgresql@16
createdb sigura_dev
```

Set `DATABASE_URL` to this local database, local `REDIS_URL`, `NEXTAUTH_URL=http://localhost:3000`, an `NEXTAUTH_SECRET` generated with `openssl rand -base64 32`, and the initial `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME`. The example does not contain ready-to-use credentials.

```sh
bun --bun prisma generate
bun run db:push
bun run setup:postgis
bun run create:admin
bun run dev
```

The app, GIS routes included, listens on port 3000. Only run `db:push` against the deliberately selected development database. Import real area master data through the Wilkerstat admin pages, check readiness and release its version; do not invent synthetic areas. Docker and Compose are for deployment, not local development/tests.

## Environment

[Operations](operations.md#environment-variables) lists variables. See [local HTTPS](setup/https-setup.md).

## Scripts

Root scripts from [package.json](../package.json):

| Script | Manifest command |
|---|---|
| `preinstall` | `bunx only-allow bun` |
| `dev` | `bun --bun next dev` |
| `dev:https` | `concurrently -k -n web,https -c blue,green "bun --bun next dev" "local-ssl-proxy --source 3001 --target 3000 --cert certs/localhost+3.pem --key certs/localhost+3-key.pem --hostname 0.0.0.0"` |
| `build` | `prisma generate && bun --bun next build --webpack` |
| `start` | `bun --bun next start` |
| `lint` | `eslint` |
| `type-check` | `tsc --noEmit` |
| `test` | `bun node_modules/vitest/vitest.mjs run` |
| `test:watch` | `bun node_modules/vitest/vitest.mjs` |
| `test:coverage` | `bun node_modules/vitest/vitest.mjs run --coverage` |
| `test:integration:setup` | `prisma generate && bun tests/support/setup-integration-db.ts` |
| `test:integration` | `bun run test:integration:setup && bun node_modules/vitest/vitest.mjs run --config vitest.integration.config.ts` |
| `db:seed` | `bun prisma/seed.ts` |
| `db:push` | `prisma db push` |
| `db:studio` | `prisma studio` |
| `setup:postgis` | `bun scripts/setup-postgis.ts` |
| `test:e2e:web` | `scripts/browser-slot.sh playwright test` |
| `test:detect` | `bun scripts/test-detect-area.ts` |
| `retire:v1` | `bun scripts/retire-v1.ts` |
| `test:db` | `bun scripts/test-db.ts` |
| `create:admin` | `bun scripts/create-admin.ts` |
| `seed:bps-users` | `bun scripts/seed-bps-users.ts` |


GIS runs `bun --watch --env-file=../../.env run src/main.ts` for development, `bun --env-file=../../.env run src/main.ts` for start, `tsc --noEmit` for typecheck and `prisma generate --schema=../../prisma/schema.prisma` for client generation. GIS test scripts delegate to root scripts with `bun run --cwd ../..`; they do not run an isolated GIS unit suite.

## Branching and commits

CI runs on pull requests and pushes to main; deployment is triggered by main or manually. Branch naming and commit conventions are operator-maintained and not set here. Do not commit, push or merge without instruction or overwrite another worktree's changes.

## Adding a feature

1. Inspect current code, schema and tests; identify ownership and invariants.
2. Add a failing behavior/contract test, then core entity, port and use case as needed.
3. Review additive SQL and validate schema changes on disposable PostGIS.
4. Implement adapter and composition; authenticate, validate and map results at route/action boundaries.
5. Verify pinned versions, project scope, offline idempotency and auth boundaries; update durable docs.
6. Run relevant gates and review the diff. The architecture allowlist is empty and locked at zero.

### New feature patterns

Follow the existing domain pattern in [architecture](architecture.md#domain-patterns). Every domain runs in Next: GIS routes in `src/app/api/gis/` call `areas()`, `wilkerstat()` and `thematic()`; projects/forms/review use Next Server Actions → composition → core → Prisma adapters; submission geometry is written by a spatial adapter in the `createWithStatusLog` transaction. Live Next composition entries include `areas()`, `thematic()`, `wilkerstat()`, `projects()`, `forms()`, `submissions()`, `users()` and `currentActor()`.

## Code conventions

Use TypeScript and the existing React App Router patterns. Keep core independent of frameworks and Prisma. App, presentation, modules, lib and actions do not access concrete databases; spatial SQL belongs in spatial adapters. Parameterized non-spatial SQL may live in repository adapters when Prisma is insufficient. Keep functions small, errors explicit and caller input immutable. Use semantic design tokens from [DESIGN](../DESIGN.md).

## Testing

```sh
bun run test
bun run lint
bun run type-check
bun run test:coverage
bun run build
```

Choose checks according to scope. Documentation changes require claims, links, headings, command checks and `git diff --check`. Integration/E2E requires a local disposable `TEST_DATABASE_URL` without query/fragment and `TEST_DATABASE_DISPOSABLE=1`; helpers derive worktree-specific `sigura_<slug>_test` and `_migration_test`. Application `DATABASE_URL` is never a fallback. See [testing](testing.md).

```sh
cp .env.test.example .env.test   # set USER
set -a; . ./.env.test; set +a
bun run test:integration
```

Web integration tests use actual Next handlers and adapters, a disposable database and mocked session. Submit/sync tests protect idempotency, pinned version, mode, location, area and assignment. For example:

```sh
bun run test:integration:setup
bun --bun vitest run --config vitest.integration.config.ts tests/integration/submissions.submit.integration.test.ts
```

Changed code targets 80% coverage; no global Vitest gate is currently enabled. [Web E2E](testing.md#web-e2e) is a role-matrix smoke, so explicitly verify affected publish, offline, review, export and map journeys rather than claiming unrun browser tests.

## Debugging

- GIS 401/403: verify the internal session; mutations and Wilkerstat imports also need ADMIN.
- Old form rejected: inspect the pinned snapshot/version; do not retarget submissions.
- Sync conflict: inspect `clientSubmissionId` and `formVersionId`; non-retryable conflicts are not network retries.
- Publish or slug conflicts can result from concurrent writes; unique constraints map to domain errors. A second concurrent review is rejected using conditional status updates, without duplicate status logs.
- Registry not ready: inspect matching master, polygon and version hash; never bypass readiness.

## Contributing

Describe the trigger, result, checks performed and limitations in the PR. Preserve other work, immutable form/area versions, outbox ownership and trust boundaries. Obtain independent review and address requested changes. [AGENTS](../AGENTS.md#verification) lists the minimum matrix.
