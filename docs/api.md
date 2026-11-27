# API SIGURA

## Ringkasan

Base web lokal `http://localhost:3000`; produksi mengikuti NEXTAUTH_URL. Route GIS memakai prefix `/api/gis` pada URL aplikasi. API menggunakan JSON, kecuali stream foto/file, CSV dan XLSX. Shape response berbeda per endpoint; tidak ada envelope global. Wilayah dan form dipin ke versi data, bukan versi path API.

Daftar di bawah mencakup route aktif dan tombstone V1. Route GIS tersedia untuk pengguna internal dengan session.

## Autentikasi

- NextAuth Credentials/session httpOnly pada `/api/auth/[...nextauth]`; credential login dibatasi rate limiter.
- Pembacaan GIS Next statis memakai `requireInternalUser`: id valid dan role ADMIN, SUPERVISOR atau ENUMERATOR. Akses publik tidak diterima pada route ini.
- Pengisian publik anonim tetap dibatasi mode form, schema versi pin dan rate limit IP; sync enumerator membutuhkan session serta izin form/assignment.

## Health dan observability

Belum ada route /health, /livez atau /metrics yang dipelihara. Workflow memeriksa `GET /api/auth/providers` sebagai probe HTTP web dan query DB untuk versi wilayah ACTIVE ber-Area. Itu tidak membuktikan seluruh alur submission/GIS sehat. Error boundary baru memakai AppError dengan status 400/401/403/404/409/410/413 dan fallback 500; route lama punya kontrak masing-masing.

## Route web aktif

| Method | Path | Kontrak akses/hasil |
|---|---|---|
| GET, POST | /api/auth/[...nextauth] | NextAuth; POST credential login dapat 429 dengan Retry-After; email tidak terdaftar dan password salah sama-sama "Email atau password salah" |
| GET | /api/areas | Tanpa pemeriksaan session pada handler; versi ACTIVE dan daftar hierarchy wilayah operasional, atau `{versionCode:null,areas:[]}` |
| GET | /api/gis/areas | Session internal; query version, level, parent opsional; daftar area |
| GET | /api/gis/areas/list | Session internal; version wajib, level/parent/q opsional, page/pageSize; pagination |
| GET | /api/gis/areas/geojson | Session internal; version, level, parent; GeoJSON FeatureCollection |
| POST | /api/submissions | Anonim, rate limit IP; envelope publik; 201 submissionId/areaCode |
| POST | /api/submissions/sync | Session; satu envelope enumerator/request; replay 200, baru 201, ID sama versi lain 409 |
| GET | /api/kegiatan/[slug]/export | ADMIN; format csv/default atau geojson, filter status/formId/q |
| GET | /api/search | ADMIN; q minimal 2 karakter, `{results:[]}` bila kosong/pendek |
| GET | /api/photos/[...path] | Stream foto dari public/uploads; handler saat ini tidak memeriksa session; path dinormalisasi/diperiksa |
| GET, POST | /api/users | GET ADMIN/SUPERVISOR; POST ADMIN, nama/email/password dan atribut user; email format valid, password minimal 6, role ADMIN/SUPERVISOR/ENUMERATOR (selain itu 400); `nip`/`phone` kosong disimpan null |
| GET, PATCH, DELETE | /api/users/[id] | GET/PATCH ADMIN; role di luar enum 400; DELETE ditolak 405, nonaktifkan melalui PATCH |
| POST | /api/users/register | Dipensiunkan: selalu 410 tanpa membaca body; buat user lewat POST /api/users |

### Query area

`version` wajib nonkosong; `level` harus PROVINSI/KABUPATEN/KECAMATAN/DESA/SLS/SUB_SLS. List paginated mengizinkan level kosong, q maksimal 100 karakter, page default 1 dan pageSize default 50 dibatasi 200; angka harus integer positif aman.

```http
GET /api/gis/areas/geojson?version=2025.2&level=SLS&parent=6501010
Cookie: <session NextAuth>
```

Response berbentuk `{"type":"FeatureCollection","features":[...]}`. Wilayah final immutable mendapat `Cache-Control: public, max-age=31536000, immutable`; DRAFT `no-store`. Contoh version/parent adalah format request, bukan jaminan data tersebut sudah dimuat.

### Envelope submission

[schema envelope](../src/modules/submissions/schema.ts) bersifat strict: field tambahan ditolak. formVersionId CUID, slug nonkosong, answers record; areaVersionCode opsional; latitude [-90,90], longitude [-180,180], accuracy nonnegatif. Contoh struktur:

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

Gunakan ID/slug/answers dari form yang benar-benar dipublish. Sync menambah `clientSubmissionId` UUID; server mengambil submittedBy dari session, tidak dari payload. Response baru `{"submissionId":"...","areaCode":"..."}` (201); sync menyertakan duplicate (false/true), replay identik 200. Error JSON tidak valid/envelope 400, session hilang 401, rate limit publik 429; validasi domain mengembalikan status/error/details. Sync menambahkan code/retryable bila tersedia. Replay ID pada versi form berbeda konflik non-retryable (409 `IDEMPOTENCY_CONFLICT`), juga bila dua request paralel ber-ID sama untuk versi berbeda saling balapan; network/5xx tetap pending di outbox. Foto yang sudah ditulis dihapus lagi bila submission tidak tersimpan.

## Route web V1 yang dipensiunkan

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

Semua mengembalikan HTTP 410 melalui `legacyApiGone`: `{"error":"API_RETIRED","message":"Endpoint SIGURA v1 telah dihentikan. Gunakan API kegiatan dan submission v2."}`. Jangan memulihkan handler/model V1.

## GIS wilayah

Browser menggunakan prefix `/api/gis` untuk route area, tematik, Wilkerstat, serta impor dan preview.

Lifecycle versi dilayani Next.js. Daftar versi (`GET /api/gis/versions`) memerlukan session internal. Mutasi admin (`POST` buat/batal/rilis/rollback dan `GET` laporan readiness) memakai `requireGisAdmin` — 401 tanpa session, 403 untuk non-admin. Kode create menerima (`YYYY.S` atau `YYYY_S`). Rilis fail-closed: `releasable` hanya untuk DRAFT tanpa blocker. Transaksi rilis/rollback memakai client GIS (pool kecil) dan advisory lock satu-impor. Versi yang sudah dipublish tidak diubah; perubahan berarti versi baru.

| Method | Path | Auth/validasi |
|---|---|---|
| GET | /api/gis/versions | Session internal; daftar versi |
| POST | /api/gis/wilkerstat/versions | ADMIN; body `{ code }` tahun.semester |
| GET | /api/gis/wilkerstat/versions/:code | ADMIN; laporan readiness |
| POST | /api/gis/wilkerstat/versions/:code/cancel | ADMIN; hanya DRAFT |
| POST | /api/gis/wilkerstat/versions/:code/release | ADMIN; 409 bila belum siap atau lock tertahan |
| POST | /api/gis/wilkerstat/versions/:code/rollback | ADMIN; hanya ARCHIVED |
| POST | /api/gis/wilkerstat/versions/:code/masters/:dataset | ADMIN; multipart field `file`; Content-Length > 20MB → 413 dan Content-Type selain multipart → 400, keduanya sebelum `formData()`; file hash yang sama → 200 `alreadyApplied`; impor ulang file berbeda men-supersede batch lama; slot concurrent → 409 |
| GET | /api/gis/wilkerstat/versions/:code/masters/:dataset | ADMIN; baris batch current; query `page`, `pageSize`, `q`, `kdkab`, `kdkec`, `kddesa` |
| GET | /api/gis/wilkerstat/versions/:code/masters/:dataset/batches | ADMIN; riwayat batch (`current`, `files.available`) |
| GET | /api/gis/wilkerstat/batches/:batchId/files/:fileId | ADMIN; unduhan sumber; nama file dibangun sistem; batch disupersede → 410 |
| POST | /api/gis/wilkerstat/versions/:code/polygon/:kabCode | ADMIN; multipart maksimum 20 MB termasuk framing; satu file per layer; `subSls` dan `bs2020` wajib, `bs2010` opsional; penggantian batch current → 201, konflik slot → 409 |
| GET | /api/gis/wilkerstat/versions/:code/polygon/:kabCode | ADMIN; status batch current |
| GET | /api/gis/wilkerstat/versions/:code/polygon/:kabCode/preview | ADMIN; FeatureCollection untuk query `layer`, default `SUB_SLS` |

Impor master dan polygon dibatasi sebelum parsing. Polygon juga memvalidasi jumlah titik dan geometri. Contoh payload create `{"code":"2025.2"}`. Rilis memerlukan readiness yang lulus.

## GIS tematik

Bacaan tematik memerlukan session internal NextAuth yang valid. Mutasi memakai `requireGisAdmin` dan mengembalikan 401 tanpa session serta 403 untuk non-admin sebelum membaca body. Query tematik dibaca tanpa trim dan dibatasi 100 karakter per nilai. Nilai berulang ditolak pada parameter wajib. Filter `level` yang berulang pada daftar dataset diabaikan.

| Method | Path | Query |
|---|---|---|
| GET | /api/gis/thematic/datasets | `version`, `level` opsional; `level` yang tidak dikenal atau berulang diabaikan |
| GET | /api/gis/thematic/template | `version`, `level` wajib; `parent` opsional; XLSX `template-tematik-<level>[-<parent>].xlsx` dari master, maks 20.000 baris (400 lebih besar) |
| GET | /api/gis/thematic/datasets/:id/rows | `parent` opsional; baris dataset + nama wilayah dari Area versi dataset; dataset tak dikenal 404 |
| GET | /api/gis/thematic/datasets/:id/choropleth | `column` wajib (400 sebelum dataset dicari); nilai numerik per kode + breaks kuantil 5 kelas `[min, p20, p40, p60, p80, max]`; tanpa nilai numerik 400 |
| GET | /api/gis/thematic/master/columns | `level` wajib; kolom `Area.attrs` yang tersedia untuk level, level tanpa definisi `[]` |
| GET | /api/gis/thematic/master/choropleth | `version`, `level`, `column` wajib; `parent` opsional; diperiksa berurut versi (404) lalu kolom (400); numerik → quantile, kategorik → `categories` terurut |
| POST | /api/gis/thematic/import | multipart `file` + `version`; dry-run; Content-Length > 20MB → 413 dan Content-Type selain multipart → 400, keduanya sebelum `formData()` |
| POST | /api/gis/thematic/import/:id/commit | JSON mapping (`name`, `joinColumn`, `level`, `columns`; `mode` new/append opsional); `createdById` dari session; import kedaluwarsa 404 |
| PATCH | /api/gis/thematic/datasets/:id | JSON metadata/label kolom; dataset tak dikenal 404 |
| DELETE | /api/gis/thematic/datasets/:id | hapus dataset beserta baris (cascade); dataset tak dikenal 404 |

Kolom commit menggunakan key, label, dan type number|string. Unit opsional. Mode append memakai targetDatasetId.

## Referensi

[Database](database.md), [arsitektur](architecture.md), [development](development.md), [route web](../src/app/api/), [manifest GIS](../src/shared/contracts/gis/endpoint-manifest.ts).
