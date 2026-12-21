# SIGURA development

## Prerequisites

Install Bun 1.4.5 or later, PostgreSQL with PostGIS and Redis. `packageManager` and `engines` in `package.json` specify Bun; `bun.lock` records dependencies.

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

Set `NODE_ENV=development`. Set `DATABASE_URL` to the local database without a query string, since the application adds pool settings to the URL. Configure local `REDIS_URL`, `NEXTAUTH_URL=http://localhost:3000`, and an auth secret from `openssl rand -base64 32` as `NEXTAUTH_SECRET`. Set the initial `ADMIN_EMAIL`, `ADMIN_PASSWORD` of at least 12 characters and, optionally, `ADMIN_NAME`.

```sh
bun --bun prisma generate
bun run db:push
bun run setup:postgis
# New email only. An existing account causes this script to log ADMIN_PASSWORD.
bun run create:admin
bun run dev
```

Web and GIS endpoints share port 3000. Use `db:push` only with a new local development database. Import approved area master data, verify readiness and release the version before collecting area-scoped data.

## Environment

[Operations](operations.md#environment-variables) lists the server environment. See [local HTTPS](setup/https-setup.md) for development certificates.

Reaching the dev server through another host, such as a Cloudflare tunnel, needs two settings: `DEV_ALLOWED_ORIGINS=<host>` so Next serves its dev resources to that host, and `NEXTAUTH_URL` set to the same public URL. `dev` uses `--webpack` because Turbopack externals such as `@prisma/client` fail to resolve under the Bun runtime.

## Scripts

Root scripts from [package.json](../package.json):

| Script | Manifest command |
|---|---|
| `preinstall` | `bunx only-allow bun` |
| `dev` | `bun --bun next dev --webpack` |
| `dev:https` | `concurrently -k -n web,https -c blue,green "bun --bun next dev --webpack" "local-ssl-proxy --source 3001 --target 3000 --cert certs/localhost+3.pem --key certs/localhost+3-key.pem --hostname 0.0.0.0"` |
| `build` | `prisma generate && bun --bun next build --webpack` |
| `start` | `bun --bun next start` |
| `lint` | `eslint` |
| `type-check` | `tsc --noEmit` |
| `test` | `bun run test:unit && bun run test:integration` |
| `test:unit` | `bun scripts/test.ts unit` |
| `test:watch` | `bun test --watch --isolate --path-ignore-patterns 'tests/integration/**' src/ tests/` |
| `test:coverage` | `bun scripts/test.ts unit --coverage` |
| `test:integration:setup` | `prisma generate && bun tests/support/setup-integration-db.ts` |
| `test:integration` | `bun run test:integration:setup && bun scripts/test.ts integration` |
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

Use the [domain patterns](architecture.md#domain-patterns). In Wilkerstat and thematic GIS handlers, enforce session and role checks before calling composition. These modules use a separate Prisma pool with up to five connections. It prefers `DIRECT_DATABASE_URL` and falls back to `DATABASE_URL`. Area reads through `areas()` use the web pool. Projects, forms and review use server actions. The submission spatial adapter writes geometry in the same transaction as the status log.

## Code conventions

Use TypeScript and the existing Next.js App Router patterns. Keep core independent of frameworks and Prisma. App, presentation, modules, lib and actions do not access concrete databases; spatial SQL belongs in spatial adapters. Parameterized non-spatial SQL may live in repository adapters when Prisma is insufficient. Keep functions small, errors explicit and caller input immutable. Use semantic design tokens from [DESIGN](../DESIGN.md).

## Testing

```sh
bun run test:unit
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
bun scripts/test.ts integration -- ./tests/integration/submissions.submit.integration.test.ts
```

[Web E2E](testing.md#web-e2e) is a role-matrix smoke, so explicitly verify affected publish, offline, review, export and map journeys rather than claiming unrun browser tests.

## Debugging

- GIS 401 or 403 responses indicate an absent session or unavailable role. Verify the local fixture and route policy.
- Old form rejected: inspect the pinned snapshot/version; do not retarget submissions.
- Sync conflict: inspect `clientSubmissionId` and `formVersionId`; non-retryable conflicts are not network retries.
- Publish or slug conflicts can result from concurrent writes; unique constraints map to domain errors. A second concurrent review is rejected using conditional status updates, without duplicate status logs.
- Registry not ready: inspect matching master, polygon and version hash; never bypass readiness.

## Contributing

Describe the trigger, result, checks performed and limitations in the PR. Preserve other work, immutable form/area versions, outbox ownership and trust boundaries. Obtain independent review and address requested changes. [AGENTS](../AGENTS.md#verification) lists the minimum matrix.
