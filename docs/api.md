# SIGURA API

## Summary

The local web base is `http://localhost:3000`; production follows `NEXTAUTH_URL`. GIS routes use the `/api/gis` prefix on the app URL. APIs use JSON except photo/file streams, CSV and XLSX. Response shape varies by endpoint; there is no global envelope. Areas and forms pin data versions, not API path versions.

The list below covers active web routes and retired V1 tombstones. GIS routes serve internal users with a session; there is no external or API-key GIS route.

## Authentication

- NextAuth Credentials uses an HTTP-only session at `/api/auth/[...nextauth]`; credential login is rate-limited.
- Static Next GIS reads use `requireInternalUser`: a valid ID and ADMIN, SUPERVISOR or ENUMERATOR role. They reject public access.
- GIS mutations, Wilkerstat imports and readiness use `requireGisAdmin`: 401 without a session, 403 for non-admins, checked before the body is read.
- Anonymous public entry remains restricted by form mode, pinned schema and IP rate limit; enumerator sync requires a session and form/assignment permission.

## Health and observability

No `/health`, `/livez` or `/metrics` route is maintained. The workflow probes `GET /api/auth/providers` and queries for an ACTIVE area version with Area rows; this does not prove all GIS/submission flows are healthy. New error boundaries map AppError to 400/401/403/404/409/410/413 with fallback 500; older routes have individual contracts.

## Active web routes

| Method | Path | Access / result |
|---|---|---|
| GET, POST | /api/auth/[...nextauth] | NextAuth; credential POST may return 429 with Retry-After; unknown email and wrong password both return "Email atau password salah" |
| GET | /api/areas | No session check in handler; ACTIVE version and operational area hierarchy, or `{versionCode:null,areas:[]}` |
| GET | /api/gis/areas | Internal session; optional version, level and parent; area list |
| GET | /api/gis/areas/list | Internal session; version required, optional level/parent/q, page/pageSize; pagination |
| GET | /api/gis/areas/geojson | Internal session; version, level, parent; GeoJSON FeatureCollection |
| POST | /api/submissions | Anonymous, IP rate limit; public envelope; 201 submissionId/areaCode |
| POST | /api/submissions/sync | Session; one enumerator envelope/request; replay 200, new 201, same ID/different version 409 |
| GET | /api/kegiatan/[slug]/export | ADMIN; csv/default or geojson, status/formId/q filters |
| GET | /api/search | ADMIN; q at least 2 characters, `{results:[]}` if empty/short |
| GET | /api/photos/[...path] | Streams photo from public/uploads; handler currently has no session check; path normalized and checked |
| GET, POST | /api/users | GET ADMIN/SUPERVISOR; POST ADMIN, name/email/password and user attributes; valid email, password at least 6, role ADMIN/SUPERVISOR/ENUMERATOR (otherwise 400); blank `nip`/`phone` become null |
| GET, PATCH, DELETE | /api/users/[id] | GET/PATCH ADMIN; invalid role returns 400; DELETE returns 405, deactivate through PATCH |
| POST | /api/users/register | Retired: always 410 without reading body; create via POST /api/users |

### Area query

`version` must be nonempty; `level` must be PROVINSI/KABUPATEN/KECAMATAN/DESA/SLS/SUB_SLS. The paginated list allows an empty level, `q` up to 100 characters, page default 1 and pageSize default 50 capped at 200; numbers must be positive safe integers.

```http
GET /api/gis/areas/geojson?version=2025.2&level=SLS&parent=6501010
Cookie: <session NextAuth>
```

The response is a GeoJSON `FeatureCollection`. Final immutable areas receive `Cache-Control: public, max-age=31536000, immutable`; DRAFT uses `no-store`. Example version/parent values illustrate format, not data availability. `tests/contracts/gis/areas.contract.test.ts` checks FeatureCollection and cache behavior.

### Submission envelope

The [envelope schema](../src/modules/submissions/schema.ts) is strict: extra fields are rejected. `formVersionId` is a CUID; slugs are nonempty and answers are a record. `areaVersionCode` is optional; latitude is [-90,90], longitude [-180,180] and accuracy nonnegative. Example structure:

```json
{
  "formVersionId": "clx00000000000000000000000",
  "projectSlug": "kegiatan",
  "formSlug": "pendataan",
  "answers": {},
  "areaVersionCode": "2025.2",
  "latitude": 2.9,
  "longitude": 117.3,
  "accuracy": 10
}
```

Use the ID, slugs and answers of a published form. Sync adds a UUID `clientSubmissionId`; submittedBy comes from the session. New submissions return `submissionId`/`areaCode` (201); sync includes `duplicate` and identical replay returns 200. Invalid JSON/envelope returns 400, missing session 401 and public rate limits 429; domain validation supplies status/error/details and sync may add code/retryable. Reusing an ID for a different form version is non-retryable 409 `IDEMPOTENCY_CONFLICT`, including concurrent races. Network/5xx stay pending; photos written for a failed submission are removed. `tests/integration/submissions.submit.integration.test.ts` checks conflicting ID/version replays.

## Retired V1 web routes

| Method | Path |
|---|---|
| GET, POST | /api/businesses |
| GET, PATCH, PUT, DELETE | /api/businesses/[id] |
| GET | /api/businesses/export |
| POST | /api/businesses/sync |
| GET | /api/businesses/viewport |
| POST | /api/detect-sls |
| GET | /api/profile/stats |
| GET | /api/sls-boundaries |
| GET | /api/sls-boundaries/viewport |
| GET | /api/stats |
| POST | /api/upload |

All return HTTP 410 through `legacyApiGone` with `{"error":"API_RETIRED","message":"Endpoint SIGURA v1 telah dihentikan. Gunakan API kegiatan dan submission v2."}`. Do not restore V1 handlers or models.

## GIS areas

The browser uses the `/api/gis` prefix for area, thematic and Wilkerstat routes, including imports and previews.

Next.js serves the version lifecycle. The version list (`GET /api/gis/versions`) needs an internal session. Admin operations (`POST` create/cancel/release/rollback and the `GET` readiness report) use `requireGisAdmin`. Create accepts `YYYY.S` or `YYYY_S`. Release fails closed: `releasable` only holds for a DRAFT without blockers. Release and rollback transactions use the GIS client (small pool) and a single-import advisory lock. A published version never changes; a change means a new version.

| Method | Path | Auth / validation |
|---|---|---|
| GET | /api/gis/versions | Internal session; version list |
| POST | /api/gis/wilkerstat/versions | ADMIN; body `{ code }` year.semester |
| GET | /api/gis/wilkerstat/versions/:code | ADMIN; readiness report |
| POST | /api/gis/wilkerstat/versions/:code/cancel | ADMIN; DRAFT only |
| POST | /api/gis/wilkerstat/versions/:code/release | ADMIN; 409 when not ready or the lock is held |
| POST | /api/gis/wilkerstat/versions/:code/rollback | ADMIN; ARCHIVED only |
| POST | /api/gis/wilkerstat/versions/:code/masters/:dataset | ADMIN; multipart field `file`; Content-Length over 20 MB → 413 and non-multipart Content-Type → 400, both before `formData()`; same file hash → 200 `alreadyApplied`; a different file supersedes the old batch; concurrent slot → 409 |
| GET | /api/gis/wilkerstat/versions/:code/masters/:dataset | ADMIN; current batch rows; query `page`, `pageSize`, `q`, `kdkab`, `kdkec`, `kddesa` |
| GET | /api/gis/wilkerstat/versions/:code/masters/:dataset/batches | ADMIN; batch history (`current`, `files.available`) |
| GET | /api/gis/wilkerstat/batches/:batchId/files/:fileId | ADMIN; source download; system-built file name; superseded batch → 410 |
| POST | /api/gis/wilkerstat/versions/:code/polygon/:kabCode | ADMIN; multipart up to 20 MB including framing; one file per layer; `subSls` and `bs2020` required, `bs2010` optional; replacing the current batch → 201, slot conflict → 409 |
| GET | /api/gis/wilkerstat/versions/:code/polygon/:kabCode | ADMIN; current batch status |
| GET | /api/gis/wilkerstat/versions/:code/polygon/:kabCode/preview | ADMIN; FeatureCollection for query `layer`, default `SUB_SLS` |

Master and polygon imports are bounded before parsing (`src/interface-adapters/http/multipart/` and `src/infrastructure/import/wilkerstat/`); polygons also validate point counts and geometry. Example create payload: `{"code":"2025.2"}`. Never release before readiness passes.

## Thematic GIS

Thematic reads need a valid internal NextAuth session. Mutations use `requireGisAdmin`. Thematic query values are read untrimmed and capped at 100 characters; repeated values are rejected on required parameters.

| Method | Path | Query / body |
|---|---|---|
| GET | /api/gis/thematic/datasets | Optional `version`, `level`; unknown or repeated `level` is ignored |
| GET | /api/gis/thematic/template | Required `version`, `level`; optional `parent`; XLSX `template-tematik-<level>[-<parent>].xlsx` from the master, at most 20,000 rows (larger → 400) |
| GET | /api/gis/thematic/datasets/:id/rows | Optional `parent`; dataset rows plus area names from the dataset's version; unknown dataset → 404 |
| GET | /api/gis/thematic/datasets/:id/choropleth | Required `column` (400 before the dataset lookup); numeric value per code plus 5-class quantile breaks `[min, p20, p40, p60, p80, max]`; no numeric values → 400 |
| GET | /api/gis/thematic/master/columns | Required `level`; available `Area.attrs` columns for the level, `[]` for a level without definitions |
| GET | /api/gis/thematic/master/choropleth | Required `version`, `level`, `column`; optional `parent`; checks version (404) then column (400); numeric → quantiles, categorical → sorted `categories` |
| POST | /api/gis/thematic/import | Multipart `file` + `version`; dry-run; Content-Length over 20 MB → 413 and non-multipart Content-Type → 400, both before `formData()` |
| POST | /api/gis/thematic/import/:id/commit | JSON mapping (`name`, `joinColumn`, `level`, `columns`; optional `mode` new/append); `createdById` comes from the session; expired import → 404 |
| PATCH | /api/gis/thematic/datasets/:id | JSON metadata/column labels; unknown dataset → 404 |
| DELETE | /api/gis/thematic/datasets/:id | Deletes the dataset and its rows (cascade); unknown dataset → 404 |

Commit columns use key, label and type `number|string` with an optional unit; append mode uses `targetDatasetId`.

## References

[Database](database.md), [arsitektur](architecture.md), [development](development.md), [route web](../src/app/api/), [manifest GIS](../src/shared/contracts/gis/endpoint-manifest.ts).
