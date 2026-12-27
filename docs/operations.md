# SIGURA operations

## Environment

Compose starts PostgreSQL 16/PostGIS, PgBouncer, Redis and the Next.js app. Host ports include 3000 for web and GIS routes, 5433 for PostgreSQL and 6432 for PgBouncer.

The `Deploy to WSL2` workflow uses a self-hosted runner on main pushes or manual dispatch. `NEXTAUTH_URL` supplies the public URL; runner hostname, staging and operator ownership are not maintained here. See [development](development.md) for non-Docker development.

## Environment variables

Do not expose `.env` or credentials in logs. Names and examples appear in [.env.production.example](../.env.production.example); source and Compose define actual behavior.

| Name | Contract |
|---|---|
| `POSTGRES_PASSWORD` | Required by Compose, no credential fallback |
| `DATABASE_URL` | Application Prisma connection through PgBouncer |
| `DIRECT_DATABASE_URL` | Direct PostgreSQL connection for entrypoint SQL and the Wilkerstat/thematic Prisma pool. Both fall back to `DATABASE_URL`. |
| `REDIS_URL` | Cache/rate limiting; Compose `redis:6379` |
| `NEXTAUTH_URL` | Public web/session origin |
| `NEXTAUTH_SECRET` | Session secret. Generate with `openssl rand -base64 32` |
| `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Garage bucket for submission photos; see [photo storage](#photo-storage). Region defaults to `garage` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Admin bootstrap, not default credentials |
| `DATABASE_CONNECTION_LIMIT`, `DATABASE_POOL_TIMEOUT` | Compose app pool settings |
| `PORT`, `NODE_ENV` | App port 3000 and production mode |
| `TEST_DATABASE_URL`, `TEST_DATABASE_DISPOSABLE` | Disposable tests only; forbidden in production |

Configure deployment credentials through workflow secrets. Keep database passwords, NextAuth secrets and admin credentials out of logs and Git.

## Photo storage

With `S3_BUCKET` set, `src/modules/attachments/photo-storage.ts` writes and reads submission photos in Garage under `photos/`, and `S3_ENDPOINT` is then required. Without it, photos go to `public/uploads/photos` inside the container; a deployment without a volume on that folder (Coolify) deletes them. Browsers never contact Garage: `/api/photos/...` streams the file, so URLs stored in answers do not change.

Give SIGURA its own bucket and key, run on the Garage host:

```bash
docker exec <garage-container> /garage bucket create sigura-foto
docker exec <garage-container> /garage key create sigura-app
docker exec <garage-container> /garage bucket allow sigura-foto --read --write --key sigura-app
```

When Garage is unreachable, a submission with a photo fails with a server error and stays in the outbox for retry. Before switching an instance that already holds photos, copy `public/uploads/photos/*` to `photos/` in the bucket; there is no fallback to the old folder.

## Build and image

The web Dockerfile uses Bun 1.4.5 Alpine, a frozen lockfile, Prisma generation, a webpack Next build and a non-root standalone runner with static assets, dependencies and operational scripts. Volumes hold uploads, PostgreSQL and Redis. Compose checks the app at `/api/auth/providers` and also checks PostgreSQL and Redis. The deployment workflow probes the application path separately.


## Deploy procedure

```mermaid
flowchart TD
  A["Review source and verify restore"] --> B["Build and start Compose"]
  B --> C["Run entrypoint SQL against the direct database connection"]
  C --> D["Gate ACTIVE Wilkerstat + Area"]
  D --> E["Bootstrap admin / seed BPS"]
  E --> F["Probe HTTP and run smoke checks"]
  D -->|"failure"| G["Stop and resolve missing area data"]
```

This is the workflow contract; documentation changes do not deploy it.

1. The operator reviews the release, secrets, volumes, capacity and a restore-tested backup. The workflow backup step uses continue-on-error and is not proof of a valid backup.
2. A main push or manual dispatch checks out source, creates secret environment, backs up, stops, builds without cache and starts Compose.
3. The web entrypoint retries direct SQL 20260719 then 20260725 up to 30 times with two-second delays, without schema push; BPS seed is nonfatal only when `BPS_USERNAMES_FILE` exists. It starts the server.
4. The workflow checks DB/environment, reruns SQL 20260719, and fails closed unless at least one ACTIVE Wilkerstat version has Area rows. Approved GIS import/release supplies the master, not deployment fallback.
5. The workflow attempts to create a missing admin, runs BPS seed and probes providers up to ten times. Admin creation failure does not stop the workflow, so verify login in the release smoke. Without `BPS_USERNAMES_FILE`, production BPS seed is skipped. To add accounts, the operator supplies a private roster and password of at least 12 characters.

```bash
   docker compose cp bps_username.txt app:/tmp/bps_username.txt
   docker compose exec -T -e BPS_USERNAMES_FILE=/tmp/bps_username.txt -e BPS_USER_PASSWORD app bun ./scripts/seed-bps-users.ts
   ```

6. The operator smoke-tests login, publication, collection, review, export and maps. An HTTP probe does not prove all domain flows.

Observe deployment:

```bash
docker compose ps
docker compose logs --tail=50 app
docker compose exec -T db pg_isready -U sigura -d sigura_production
curl -fsS http://localhost:3000/api/auth/providers
docker compose exec -T db psql -U sigura -d sigura_production -Atc 'SELECT count(*) FROM "Area" a JOIN "WilkerstatVersion" v ON v.id=a."versionId" WHERE v.status=$$ACTIVE$$;'
```

After review and backup, an operator can apply web SQL manually against a database with an existing V2 baseline:

```bash
docker compose exec -T app sh -c 'DATABASE_URL="$DIRECT_DATABASE_URL" ./node_modules/.bin/prisma db execute --schema=prisma/schema.prisma --file=prisma/migrations/20260719000000_submission_idempotency_v1_retirement/migration.sql'
docker compose exec -T app sh -c 'DATABASE_URL="$DIRECT_DATABASE_URL" ./node_modules/.bin/prisma db execute --schema=prisma/schema.prisma --file=prisma/migrations/20260725000000_wilkerstat_master_registry/migration.sql'
```

For an empty database the web entrypoint applies `prisma/bootstrap/baseline.sql` (a schema snapshot) and `scripts/setup-postgis.ts` once; databases with `Submission` are skipped. After a schema change, regenerate the baseline with `bun --bun prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > prisma/bootstrap/baseline.sql`. See [database](database.md#migrations).

## Health check and monitoring

Monitor containers, entrypoint failures, NextAuth providers HTTP, DB/Redis connections, master readiness and sync/review logs. Do not log credentials, tokens or sensitive responses. Alerting, log retention and on-call ownership are operator-maintained and not set here.

## Backup and restore

Database and photos (Garage bucket or uploads volume) must be restored together. The workflow retains five nonempty `backup_*.sql` files but does not test restoration. The operator maintains secure off-container/off-workspace storage, encryption and retention.

```bash
docker compose exec -T db pg_dump -U sigura sigura_production > backup.sql
```

Test restore on a separate disposable instance and compare counts, constraints, versions, attachments and checksums. Production restore is operator-only during a maintenance window after stopping mutations and checking the target. `make backup-db`/`restore-db` are legacy wrappers; agents must not run them without operator instruction.

## Rollback

Record the previous commit/image. Stop mutations and select a previous image compatible with additive SQL; do not reset/drop schema to undo new data. Restore DB, uploads and versioned data together only when forward fix/application rollback is insufficient. Automated commands and RPO/RTO are operator-maintained and not set here.

### V1 retirement

`bun run retire:v1` without flags is a read-only audit. `--apply` is outside deployment/CI and requires an authorized operator, maintenance window, nonempty valid backup and restore test. Gates require `--confirm=RETIRE_SIGURA_V1`, `--backup-verified=RESTORE_TESTED` and `--backup-file=/absolute/path/backup.sql`. The script checks migration data, approved audit and area equivalence before transactional drops. This document does not authorize apply. Never revive retired Business/SLSBoundary, old sync/IndexedDB, spatial fallbacks or one-time migrations.

## Incident playbook

| Symptom | Operator investigation |
|---|---|
| Entrypoint timeout | Check DB health, direct connection and SQL; do not substitute db push |
| Area readiness failure | Check ACTIVE version/Area, registry and manifest; import/release approved master without synthetic areas |
| GIS 401/403 | Verify the application session and required role in the GIS policy |
| Submission conflict | Check pinned version and client UUID; never retarget or retry non-retryable conflicts |
| Pending offline | Check active owner, network/5xx and cached snapshot; preserve/export other users' and blocked legacy rows |
| App does not open offline | The officer must open `/lapangan` online once; it registers the worker and saves their assigned forms (`src/lib/offline-pages.ts`). `/sw.js`, `/workbox-*.js` and `/fallback-*.js` must return 200 without a session |
| Missing photos | Check `S3_*` and the Garage bucket, or the uploads mount, and restore matching backup |
| HTTP works but data fails | Providers is only an auth HTTP probe; check DB, SQL/indexes, master and domain smoke |

## Recovery

**Credential warning.** If the configured email already exists, [the bootstrap script](../scripts/create-admin.ts) logs the supplied `ADMIN_PASSWORD` and account information. It does not verify or reset the existing password. Check for an existing account first and do not run this command in a recorded session. Treat captured output as sensitive and rotate any exposed credential.

Bootstrap admin from environment and create-admin only after checking existing accounts. Other password recovery procedures are operator-maintained and not set here. Regenerate the Prisma client from reviewed schema source, not unreviewed production introspection. Seeds do not replace data/master recovery. [Nginx](../nginx/README.md) is an SSL option only when the operator enables its Compose block.
