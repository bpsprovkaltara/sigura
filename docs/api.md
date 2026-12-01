# SIGURA API

## Summary

The local web base is `http://localhost:3000`; production follows `NEXTAUTH_URL`. Local GIS uses `http://localhost:4000` without a global prefix. APIs use JSON except photo/file streams, CSV and XLSX. Response shape varies by endpoint; there is no global envelope. Areas and forms pin data versions, not API path versions.

The list below covers active web routes and retired V1 tombstones. No external web route `/api/external/v1/gis` exists; external consumers use the GIS service according to operator deployment.

## Authentication

- NextAuth Credentials uses an HTTP-only session at `/api/auth/[...nextauth]`; credential login is rate-limited.
- Static Next GIS reads use `requireInternalUser`: a valid ID and ADMIN, SUPERVISOR or ENUMERATOR role. They reject public access.
- Nest mutations use `JwtGuard`: a NextAuth Bearer token and ADMIN role. Consumer reads use `ApiKeyGuard`: `X-API-Key` → SHA-256 → active `ApiClient`.
- The browser proxy requires a session raw token and adds `GIS_API_KEY` only server-side when configured. JWT and API key are not interchangeable.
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
| GET, POST, PATCH, DELETE | /api/gis-proxy/[...path] | Internal GIS rewrite destination; session; preserves upstream status |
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

The browser uses `/api/gis` for Nest endpoints not yet moved. Three static Next area endpoints take precedence over the `afterFiles` rewrite to proxy. Direct Nest routes:

| Method | Path | Auth / validation |
|---|---|---|
| GET | /versions | API key; version list |
| POST | /wilkerstat/versions | JWT ADMIN; code in year.semester format, accepting dot/underscore |
| GET | /wilkerstat/versions/:code | JWT ADMIN; readiness report |
| POST | /wilkerstat/versions/:code/cancel | JWT ADMIN; version lifecycle |
| POST | /wilkerstat/versions/:code/release | JWT ADMIN; readiness and release |
| POST | /wilkerstat/versions/:code/rollback | JWT ADMIN; area rollback |
| POST, GET | /wilkerstat/versions/:code/masters/:dataset | JWT ADMIN; multipart file upload or registry query |
| GET | /wilkerstat/versions/:code/masters/:dataset/batches | JWT ADMIN; batch audit |
| POST, GET | /wilkerstat/versions/:code/polygon/:kabCode | JWT ADMIN; paket multipart per layer/status |
| GET | /wilkerstat/versions/:code/polygon/:kabCode/preview | JWT ADMIN; layer defaults to SUB_SLS |
| GET | /wilkerstat/batches/:batchId/files/:fileId | JWT ADMIN; download sumber |
| GET | /areas, /areas/list, /areas/geojson | direct Nest API key; version/level/parent and pagination |

Master/polygon imports use bounded-size/complexity parsers from `wilkerstat-input-limits.ts`, transactions and cross-validation of registry slots. Consult code for exact limits and polygon fields. Example create payload: `{"code":"2025.2"}`. Never release before readiness passes. Root tests cover Nest HTTP boundaries with admin JWT/API keys.

## Thematic GIS

| Method | Path | Auth/input |
|---|---|---|
| POST | /thematic/import | JWT ADMIN; multipart file and version; dry-run |
| POST | /thematic/import/:id/commit | JWT ADMIN; name, joinColumn, level, columns; optional new/append mode |
| GET | /thematic/template | API key; version, level, optional parent; XLSX |
| GET | /thematic/datasets | API key; optional version/level |
| PATCH, DELETE | /thematic/datasets/:id | JWT ADMIN; metadata/column labels or delete |
| GET | /thematic/datasets/:id/rows | API key; optional parent |
| GET | /thematic/datasets/:id/choropleth | API key; column |
| GET | /thematic/master/columns | API key; level |
| GET | /thematic/master/choropleth | API key; version, level, column, optional parent |

Commit columns use key/label/type `number|string` with optional unit; append uses `targetDatasetId`. JWT/API-key guards still apply through the proxy.

## References

[Database](database.md), [arsitektur](architecture.md), [development](development.md), [route web](../src/app/api/), [manifest GIS](../src/shared/contracts/gis/endpoint-manifest.ts), [controller Wilkerstat](../services/gis/src/wilkerstat/wilkerstat.controller.ts), [controller area](../services/gis/src/areas/areas.controller.ts), [controller tematik](../services/gis/src/thematic/thematic.controller.ts).
