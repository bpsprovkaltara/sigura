# Testing

Run `bun run test:unit` for unit tests, `bun run test` for unit and integration tests, and `bun run test:coverage` for unit coverage. Use the disposable databases below for integration and browser checks.

Unit and integration tests run on `bun test`, as in Menara (workspace ADR 0003), through `scripts/test.ts`. The wrapper splits the lanes and kills a run after `SIGURA_TEST_TIMEOUT_MS` (default 10 minutes), because `bun test` can hang without an error when a mock factory is async. `--isolate` is required (also set in `bunfig.toml`), since `mock.module` otherwise leaks between files. Import test APIs from `bun:test`. Bun 1.3.x lacks `vi.hoisted`, `vi.mocked`, `vi.stubEnv` and `expect.fail`, so use `hoisted`, `mocked`, `stubEnv`, `unstubAllEnvs` and `fail` from `tests/support/bun-compat.ts`. Coverage reports lines and functions only. Bun's `.resolves`/`.rejects` need a real Promise, so wrap Prisma calls as `expect(Promise.resolve(prisma.x.count()))`, and use `spyOnProxy` instead of `vi.spyOn` on the Prisma client or its model delegates, where Bun's spy doesn't attach.

## Test database

| Variable | Purpose |
|---|---|
| `TEST_DATABASE_URL` | Local PostgreSQL/PostGIS server, normally without database name, query or fragment |
| `TEST_DATABASE_DISPOSABLE` | Must be `1` before helpers mutate a schema |
| `TEST_DB_SLUG` | Optional worktree slug override |

`tests/support/integration-database.ts` derives `sigura_<slug>_test` and `sigura_<slug>_migration_test`, creating missing databases through the server's `postgres` database. Names match `^[a-z0-9_]+_test$` and are at most 53 characters. A URL containing a database name is used as supplied; the application `DATABASE_URL` is never a fallback. Setup runs Prisma schema push and registry SQL on every run; no `_tmpl_test` template exists.

```sh
cp .env.test.example .env.test   # set USER
set -a; . ./.env.test; set +a
bun run test:integration
```

Compose uses PostgreSQL 16 with PostGIS. A major-version upgrade of an existing volume needs a controlled dump and restore. See [operations](operations.md).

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

`playwright.config.ts` starts Next on a free port without reusing an existing server. Setup creates and seeds a separate `sigura_<slug>_e2e_test` database, then builds unless `E2E_SKIP_BUILD=1`. CI builds Next in a separate step and runs Playwright with `E2E_SKIP_BUILD=1`, so `Collecting build traces` cannot consume the `webServer` timeout. Each run uses a random `NEXTAUTH_SECRET`; Redis is disabled, and the PWA service worker is blocked except in `e2e/offline.spec.ts`, which relaunches the app offline, fills in a form that was never opened and sends it once back online.

`e2e/auth.setup.ts` logs in active accounts and stores ignored auth state. `e2e/role-matrix.spec.ts` checks each role home and an unauthorized role page: admin uses `/kegiatan`; supervisor uses `/peta-tematik` and is rejected from `/kegiatan`; enumerators use `/lapangan` and are rejected from `/wilkerstat`. The inactive account is denied login. Chromium runs headless; CI uploads traces, screenshots and reports on failure.

## Development seed

`bun run db:seed` reads `DATABASE_URL`, is idempotent and resets fixture accounts. It rejects production, non-local hosts (including `?host=` overrides), and names outside `sigura`, `*_dev` and `*_test`. Production admin creation uses `bun run create:admin` in the appropriate environment. Guard and fixture tests are in `tests/test-accounts.test.ts`.
