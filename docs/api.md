# SIGURA API

## Summary

The local web base is `http://localhost:3000`; production follows `NEXTAUTH_URL`. APIs use JSON except photo/file streams, CSV and XLSX. Response shape varies by endpoint; there is no global envelope. Areas and forms pin data versions, not API path versions.

The list below covers the active web and GIS routes plus retired V1 handlers.

## Authentication

- NextAuth Credentials uses an HTTP-only session at `/api/auth/[...nextauth]`; credential login is rate-limited.
- Internal GIS reads use a session and `requireGisRead`. The recognized roles are ADMIN, SUPERVISOR and ENUMERATOR.
- Wilkerstat administration and thematic mutations require an ADMIN session. See [GIS policies](../src/application/policies/gis-access.ts).
- Anonymous public entry remains restricted by form mode, pinned schema and IP rate limit; enumerator sync requires a session and form/assignment permission.

## Health and observability

No `/health`, `/livez` or `/metrics` route is maintained. The workflow probes `GET /api/auth/providers` and queries for an ACTIVE area version with Area rows; this does not prove all GIS/submission flows are healthy. New error boundaries map AppError to 400/401/403/404/409/410/413 with fallback 500; older routes have individual contracts.

## Active web routes

| Method | Path | Access / result |
|---|---|---|
| GET, POST | /api/auth/[...nextauth] | NextAuth; credential POST may return 429 with Retry-After; unknown email and wrong password both return "Email atau password salah" |
| GET | /api/areas | No session check in handler; ACTIVE version and operational area hierarchy, or `{versionCode:null,areas:[]}` |
| GET | /api/gis/areas | Internal session; requires version and level, with optional parent; area list |
| GET | /api/gis/areas/list | Internal session; version required, optional level/parent/q, page/pageSize; pagination |
| GET | /api/gis/areas/geojson | Internal session; requires version and level, with optional parent; GeoJSON FeatureCollection |
| POST | /api/submissions | Anonymous, IP rate limit; public envelope; 201 submissionId/areaCode |
| POST | /api/submissions/sync | Session; one enumerator envelope/request; replay 200, new 201, same ID/different version 409 |
| GET | /api/kegiatan/[slug]/export | ADMIN; csv/default or geojson, status/formId/q filters |
| GET | /api/search | ADMIN; q at least 2 characters, `{results:[]}` if empty/short |
| GET | /api/photos/[...path] | Streams photo from the Garage bucket, or public/uploads when `S3_BUCKET` is unset; handler currently has no session check; path normalized and checked |
| GET, POST | /api/users | GET ADMIN/SUPERVISOR; POST ADMIN, name/email/password and user attributes; valid email, password at least 6, role ADMIN/SUPERVISOR/ENUMERATOR (otherwise 400); blank `nip`/`phone` become null |
| GET, PATCH, DELETE | /api/users/[id] | GET/PATCH ADMIN; invalid role returns 400; DELETE returns 405, deactivate through PATCH |
| POST | /api/users/register | Retired: always 410 without reading body; create via POST /api/users |

### Area query

All three area routes require a nonempty `version`. The area and GeoJSON routes require `level`. The paginated list allows it to be omitted. When provided, the level must be PROVINSI, KABUPATEN, KECAMATAN, DESA, SLS or SUB_SLS. The paginated list accepts `q` up to 100 characters and defaults to `page=1` and `pageSize=50`. Both numbers must be positive safe integers. The page size is capped at 200.

```http
GET /api/gis/areas/geojson?version=2025.2&level=SLS&parent=6501010
Cookie: <session NextAuth>
```

The response is a GeoJSON `FeatureCollection`. DRAFT versions use `Cache-Control: no-store`. Other version statuses use `Cache-Control: public, max-age=31536000, immutable`. Example version and parent values illustrate the format. `tests/contracts/gis/areas.contract.test.ts` checks the response shape and cache behavior.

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

Use the web origin and prefix every path in the GIS and thematic tables below with `/api/gis`. The handlers run in Next.js.

| Method | Path | Auth / validation |
|---|---|---|
| GET | /versions | session; version list |
| POST | /wilkerstat/versions | ADMIN session; code in year.semester format, accepting dot/underscore |
| GET | /wilkerstat/versions/:code | ADMIN session; readiness report |
| POST | /wilkerstat/versions/:code/cancel | ADMIN session; version lifecycle |
| POST | /wilkerstat/versions/:code/release | ADMIN session; readiness and release |
| POST | /wilkerstat/versions/:code/rollback | ADMIN session; area rollback |
| POST, GET | /wilkerstat/versions/:code/masters/:dataset | ADMIN session; multipart file upload or registry query |
| GET | /wilkerstat/versions/:code/masters/:dataset/batches | ADMIN session; batch audit |
| GET | /wilkerstat/versions/:code/polygon/:kabCode | ADMIN session; package status for the district |
| POST | /wilkerstat/versions/:code/polygon/:kabCode | ADMIN session; multipart files `subSls`, `bs2020` and optional `bs2010` |
| GET | /wilkerstat/versions/:code/polygon/:kabCode/preview | ADMIN session; layer defaults to SUB_SLS |
| GET | /wilkerstat/batches/:batchId/files/:fileId | ADMIN session; source download |
| GET | /areas, /areas/list, /areas/geojson | Internal session. See [area query](#area-query) for each input contract. |

Master and polygon imports use size and complexity limits, transactions and cross-validation of registry slots. See [upload limits](../src/interface-adapters/http/multipart/wilkerstat-limits.ts) and [polygon layer definitions](../src/core/services/wilkerstat/datasets.ts). A create request can use `{"code":"2025.2"}`. Release requires a passing readiness report.

## Thematic GIS

| Method | Path | Auth/input |
|---|---|---|
| POST | /thematic/import | ADMIN session; multipart file and version; dry-run |
| POST | /thematic/import/:id/commit | ADMIN session; name, joinColumn, level, columns; optional new/append mode |
| GET | /thematic/template | session; version, level, optional parent; XLSX |
| GET | /thematic/datasets | session; optional version/level |
| PATCH, DELETE | /thematic/datasets/:id | ADMIN session; metadata/column labels or delete |
| GET | /thematic/datasets/:id/rows | session; optional parent |
| GET | /thematic/datasets/:id/choropleth | session; column |
| GET | /thematic/master/columns | session; level |
| GET | /thematic/master/choropleth | session; version, level, column, optional parent |

Commit columns use key/label/type `number|string` with optional unit; append uses `targetDatasetId`.

## References

[Database](database.md), [architecture](architecture.md), [development](development.md), [web routes](../src/app/api/), [GIS endpoint manifest](../src/shared/contracts/gis/endpoint-manifest.ts), [Wilkerstat version route](../src/app/api/gis/wilkerstat/versions/route.ts), [area route](../src/app/api/gis/areas/route.ts), [thematic datasets route](../src/app/api/gis/thematic/datasets/route.ts).
