# API SIGURA

## Ringkasan

Base web lokal `http://localhost:3000`; produksi mengikuti NEXTAUTH_URL. Base GIS lokal `http://localhost:4000` tanpa global prefix. API menggunakan JSON, kecuali stream foto/file, CSV dan XLSX. Shape response berbeda per endpoint; tidak ada envelope global. Wilayah dan form dipin ke versi data, bukan versi path API.

Ada 25 file Route Handler web dalam working tree. Daftar di bawah mencakup route aktif dan tombstone V1. Tidak ada route web eksternal `/api/external/v1/gis`; konsumen eksternal memakai service GIS langsung sesuai deployment yang ditetapkan operator.

## Autentikasi

- NextAuth Credentials/session httpOnly pada `/api/auth/[...nextauth]`; credential login dibatasi rate limiter.
- Pembacaan GIS Next statis memakai `requireInternalUser`: id valid dan role ADMIN, SUPERVISOR atau ENUMERATOR. Akses publik tidak diterima pada route ini.
- Mutasi/admin Nest memakai JwtGuard: Bearer token NextAuth dan role ADMIN. Read konsumen memakai ApiKeyGuard: `X-API-Key` → SHA-256 → ApiClient aktif.
- Proxy browser memerlukan session raw token, lalu menambahkan GIS_API_KEY hanya di server jika dikonfigurasi. JWT dan API key bukan pengganti satu sama lain.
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
| GET, POST, PATCH, DELETE | /api/gis-proxy/[...path] | Destinasi internal rewrite GIS; session; mempertahankan status upstream |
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

Browser menggunakan prefix `/api/gis`. Route Next untuk area, bacaan/mutasi tematik, lifecycle versi Wilkerstat, dan impor/baca master serta polygon dicocokkan lebih dulu; URL GIS lain diteruskan oleh rewrite `fallback` ke proxy.

Lifecycle versi dilayani Next.js. Daftar versi (`GET /api/gis/versions`) memerlukan session internal. Mutasi admin (`POST` buat/batal/rilis/rollback dan `GET` laporan readiness) memakai `requireGisAdmin` — 401 tanpa session, 403 untuk non-admin. Kode create mengikuti DTO Nest (`YYYY.S` atau `YYYY_S`). Rilis fail-closed: `releasable` hanya untuk DRAFT tanpa blocker. Transaksi rilis/rollback memakai client GIS (pool kecil) dan advisory lock satu-impor. Versi yang sudah dipublish tidak diubah; perubahan berarti versi baru.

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

Route langsung Nest yang masih tersedia:

| Method | Path | Auth/validasi |
|---|---|---|
| POST, GET | /wilkerstat/versions/:code/polygon/:kabCode | JWT ADMIN; paket multipart per layer/status |
| GET | /wilkerstat/versions/:code/polygon/:kabCode/preview | JWT ADMIN; layer default SUB_SLS |
| GET | /areas, /areas/list, /areas/geojson | API key langsung Nest; query version/level/parent dan pagination |

Import master Next memakai batas `wilkerstat-limits.ts` (20MB ditolak sebelum parse). Impor polygon Next memakai parser, batas geometri, dan transaksi slot registry yang sama dengan Nest. Contoh payload create `{"code":"2025.2"}`; release tidak boleh dilakukan sebelum readiness lolos. Root package tests mencakup HTTP boundary Nest dengan JWT admin/API key; lihat development.

## GIS tematik

Seluruh endpoint tematik browser dilayani Next.js. Bacaan memerlukan session internal NextAuth yang valid (401 jika tidak valid), bukan API key. Mutasi (import, commit, PATCH, DELETE) memakai `requireGisAdmin` — 401 tanpa session, 403 untuk non-admin — sebelum unggahan atau JSON dibaca. Nilai query dibaca apa adanya seperti `@Query()` Nest (tanpa trim), dibatasi 100 karakter per nilai, dan nilai berulang mengembalikan 400 (Nest membacanya sebagai array). Urutan pemeriksaan, pesan 400/404, payload, dan byte XLSX template sama dengan Nest; uji paritas integrasi menjaga keduanya tetap sama.

| Method | Path | Query |
|---|---|---|
| GET | /api/gis/thematic/datasets | `version`, `level` opsional; `level` yang tidak dikenal atau berulang diabaikan seperti di Nest |
| GET | /api/gis/thematic/template | `version`, `level` wajib; `parent` opsional; XLSX `template-tematik-<level>[-<parent>].xlsx` dari master, maks 20.000 baris (400 lebih besar) |
| GET | /api/gis/thematic/datasets/:id/rows | `parent` opsional; baris dataset + nama wilayah dari Area versi dataset; dataset tak dikenal 404 |
| GET | /api/gis/thematic/datasets/:id/choropleth | `column` wajib (400 sebelum dataset dicari); nilai numerik per kode + breaks kuantil 5 kelas `[min, p20, p40, p60, p80, max]`; tanpa nilai numerik 400 |
| GET | /api/gis/thematic/master/columns | `level` wajib; kolom `Area.attrs` yang tersedia untuk level, level tanpa definisi `[]` |
| GET | /api/gis/thematic/master/choropleth | `version`, `level`, `column` wajib; `parent` opsional; diperiksa berurut versi (404) lalu kolom (400); numerik → quantile, kategorik → `categories` terurut |
| POST | /api/gis/thematic/import | multipart `file` + `version`; dry-run; Content-Length > 20MB → 413 dan Content-Type selain multipart → 400, keduanya sebelum `formData()` |
| POST | /api/gis/thematic/import/:id/commit | JSON mapping (`name`, `joinColumn`, `level`, `columns`; `mode` new/append opsional); `createdById` dari session; import kedaluwarsa 404 |
| PATCH | /api/gis/thematic/datasets/:id | JSON metadata/label kolom; dataset tak dikenal 404 |
| DELETE | /api/gis/thematic/datasets/:id | hapus dataset beserta baris (cascade); dataset tak dikenal 404 |

Endpoint Nest langsung untuk baris di tabel berikut tetap tersedia (JWT ADMIN untuk mutasi, API key untuk GET). Browser menulis lewat URL `/api/gis/...` yang sekarang dicocokkan route Next, bukan proxy.

Route langsung Nest:

| Method | Path | Auth/input |
|---|---|---|
| POST | /thematic/import | JWT ADMIN; multipart file dan version; dry-run |
| POST | /thematic/import/:id/commit | JWT ADMIN; name, joinColumn, level, columns; mode new/append opsional |
| GET | /thematic/template | API key; version, level, parent opsional; XLSX |
| GET | /thematic/datasets | API key; version/level opsional |
| PATCH, DELETE | /thematic/datasets/:id | JWT ADMIN; metadata/label kolom atau hapus |
| GET | /thematic/datasets/:id/rows | API key; parent opsional |
| GET | /thematic/datasets/:id/choropleth | API key; column |
| GET | /thematic/master/columns | API key; level |
| GET | /thematic/master/choropleth | API key; version, level, column, parent opsional |

Kolom commit menggunakan key/label/type number|string, unit opsional; append memakai targetDatasetId. JWT/API key tetap mengikuti guard endpoint, termasuk ketika diakses melalui proxy.

## Referensi

[Database](database.md), [arsitektur](architecture.md), [development](development.md), [route web](../src/app/api/), [manifest GIS](../src/shared/contracts/gis/endpoint-manifest.ts), [controller Wilkerstat](../services/gis/src/wilkerstat/wilkerstat.controller.ts), [controller area](../services/gis/src/areas/areas.controller.ts), [controller tematik](../services/gis/src/thematic/thematic.controller.ts).
