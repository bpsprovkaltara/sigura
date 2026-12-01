# Testing

Workspace rules are in `TESTING.md` (§2–§5); this document records SIGURA-specific setup.

## Test database

| Variable | Purpose |
|---|---|
| `TEST_DATABASE_URL` | Local PostgreSQL/PostGIS server, normally without database name, query or fragment |
| `TEST_DATABASE_DISPOSABLE` | Must be `1` before helpers mutate a schema |
| `TEST_DB_SLUG` | Optional worktree slug override |

`services/gis/test/integration-database.ts` derives `sigura_<slug>_test` and `sigura_<slug>_migration_test`, creating missing databases through the server's `postgres` database. Names match `^[a-z0-9_]+_test$` and are at most 53 characters. A URL containing a database name is used as supplied; the application `DATABASE_URL` is never a fallback. Setup runs Prisma schema push and registry SQL on every run; no `_tmpl_test` template exists.

```sh
cp .env.test.example .env.test   # set USER
set -a; . ./.env.test; set +a
bun run test:integration
bun run test:e2e
```

CI uses `postgis/postgis:16-3.5`. Compose production data uses PostgreSQL 14; upgrading its persistent volume requires controlled dump/restore, not just an image change.

## Test accounts

The source of truth is `prisma/test-accounts.ts`; `TEST_PASSWORD=Test1234!` is a non-secret fixture.

| Email | Role | Active | Purpose |
|---|---|---|---|
| `admin@test.local` | ADMIN | Yes | Admin |
| `supervisor@test.local` | SUPERVISOR | Yes | Supervisor |
| `enumerator@test.local` | ENUMERATOR | Yes | Enumerator |
| `pegawai2@test.local` | ENUMERATOR | Yes | Same-role isolation |
| `nonaktif@test.local` | ENUMERATOR | No | Login rejection |
| `tanpaunit@test.local` | ENUMERATOR | Yes | No project membership |

Access depends on `ProjectMember` and `Assignment`, not organizational unit. The seed does not create a project; isolation needs project fixtures.

## Web E2E

```sh
set -a; . ./.env.test; set +a
bunx playwright install chromium
bun run test:e2e:web
E2E_SKIP_BUILD=1 bun run test:e2e:web
```

`playwright.config.ts` starts Next on a free port without reusing an existing server. Setup creates and seeds a separate `sigura_<slug>_e2e_test` database, then builds unless `E2E_SKIP_BUILD=1`. Each run uses a random `NEXTAUTH_SECRET`; Redis and the PWA service worker are disabled. GIS is not started, so connection errors from GIS-dependent pages are expected.

`e2e/auth.setup.ts` logs in active accounts and stores ignored auth state. `e2e/role-matrix.spec.ts` checks each role home and an unauthorized role page: admin uses `/kegiatan`; supervisor uses `/peta-tematik` and is rejected from `/kegiatan`; enumerators use `/lapangan` and are rejected from `/wilkerstat`. The inactive account is denied login. Chromium runs headless; CI uploads traces, screenshots and reports on failure.

## Development seed

`bun run db:seed` reads `DATABASE_URL`, is idempotent and resets fixture accounts. It rejects production, non-local hosts (including `?host=` overrides), and names outside `sigura`, `*_dev` and `*_test`. Production admin creation uses `bun run create:admin` in the appropriate environment. Guard and fixture tests are in `tests/test-accounts.test.ts`.
