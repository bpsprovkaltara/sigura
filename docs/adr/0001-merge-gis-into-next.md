---
status: accepted
---

# Merge the GIS service into the Next.js app

The NestJS GIS service (`services/gis/`) is retired and its `thematic` and `wilkerstat` modules move into the Next.js app. Total memory is the priority: one runtime and one container are removed, and the logic already shares `src/core` and the Prisma repositories. No external client calls GIS (the `ApiClient` table is unused), so the separate trust boundary no longer protects anything.

## Considered options

- **Hono/Elysia on Bun, still separate**: smaller than Nest, but keeps a second process and the proxy.
- **Go or Rust rewrite**: lowest per-process memory, but drops Prisma and the shared `src/core` imports, so every invariant is rewritten and retested.
- **Stay on Nest**: rejected for the memory cost of a second runtime.

## Consequences

- Heavy imports and `thematic` queries now share a process with the web app. Mitigations: the 20 MB upload cap checked on `Content-Length` before `formData()`, and a dedicated Prisma client for GIS work that reads `DIRECT_DATABASE_URL` and falls back to `DATABASE_URL` (long import transactions must not hold a PgBouncer slot). Streaming parsing is a known shortcut to revisit if memory proves otherwise.
- Browser URLs under `/api/gis/*` stay identical; only the `next.config.ts` rewrite target changes, one module at a time.
- Admin routes use `getServerSession` plus the `ADMIN` role. The Bearer-token path, `ApiKeyGuard` and `create-api-client.ts` are removed; the `ApiClient` table stays until a separate retirement (migrations remain additive).
- The Nest service and the Coolify app `sigura:main-core` stay deployed, unused, for one release after the last module moves, so rollback is a rewrite revert. Then remove them, plus `GIS_URL` and `GIS_API_KEY` on `main-web`, the `GIS_API_KEY` secret in `deploy.yml`, and the `gis` service in `docker-compose.yml`.
- Behavior parity is required before cutover: 401/403, the upload limit, readiness, superseded batches and the per-user idempotency rules, covered by Vitest handler tests and the existing Wilkerstat integration tests.
- `CLAUDE.md`, `docs/architecture.md` and `docs/operations.md` describe GIS as a separate NestJS process and must be updated when the first module moves.
