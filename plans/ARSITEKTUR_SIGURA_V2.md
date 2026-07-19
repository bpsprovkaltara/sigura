# SIGURA v2 — Spatial Data Collection Platform: Evaluasi Arsitektur & Rencana


## Context

SIGURA berevolusi dari "aplikasi pendataan usaha" menjadi **platform pengumpulan data spasial generik**: Admin membuat Kegiatan (Project) → Kuesioner dinamis (Form) → pengisian oleh enumerator (offline, ketat) atau publik (self-submission, longgar) → semua submission ber-geometri → output dashboard, tabel+export, dan peta per kegiatan. `Business` tidak lagi entitas inti — hanya salah satu jenis data.

Dokumen ini = hasil evaluasi arsitektur kritis (12 pertanyaan user) + rekomendasi + roadmap fase.

## Verdict

Konsep benar — pola terbukti (ODK, KoboToolbox, Epicollect5, Survey123): Project → Form versioned → Submission JSONB + PostGIS geometry. Tiga catatan jujur:

1. **Build-vs-adopt**: ini mendesain ulang KoboToolbox. Alasan valid build sendiri: PWA tanpa install APK, integrasi boundary SLS/kode wilayah BPS, UX peta custom, kedaulatan data pemda, kontrol penuh.
2. **Ini rewrite, bukan refactor**: `Business` hardcoded di Dexie, sync, form, API, peta. Estimasi jujur 1.5–3 bulan solo sampai platform matang. Fase disusun agar tiap fase sudah memberi nilai.
3. Genericization menghapus hack terburuk desain sebelumnya (mapping jawaban → kolom Business via whitelist). Poin kuat.

## Kekurangan konsep awal (ditambahkan ke desain)

- **Assignment**: enumerator × form × wilayah (kode SLS / polygon). Tanpa ini, data ganda.
- **FormVersion immutable**: submission pin ke versi. Non-negotiable — tidak bisa di-retrofit murah.
- **Dedup spasial**: `ST_DWithin` saat review, tandai kandidat duplikat.
- **Workflow review**: PENDING → APPROVED / REJECTED / REVISION + `StatusLog` (audit trail).
- **RBAC per kegiatan**: `ProjectMember(userId, projectId, role)` — role global tidak cukup.
- **Export**: flatten JSONB → CSV/XLSX + GeoJSON.
- **Storage adapter**: foto via interface (Local sekarang, S3/MinIO nanti).

## Risiko technical debt (ranking)

1. **Offline sync generik** — terbesar. Mitigasi: pola **outbox** (Dexie satu tabel `pending_submissions` payload opaque + blob foto, replay ke satu endpoint sync). Fase terpisah (F4), hanya mode enumerator.
2. **Dua pipeline paralel** Business lama + Submission baru — "sementara" jadi permanen. Mitigasi: migrasi penuh (lihat Migrasi).
3. **Form builder custom** — lubang waktu. Mitigasi: mulai dari palet tipe sederhana (80% kebutuhan sensus), logic menyusul.
4. **JSONB tanpa strategi query** — GIN index sejak awal; generated columns untuk field hot-filter bila terbukti perlu.

## Domain Model

```
User ──< ProjectMember >── Project (Kegiatan: nama, deskripsi, periode, status, wilayah, settings)
                              ├──< Form (Kuesioner)
                              │      geoConfig: { location: required|optional|none,
                              │                   photos: {min,max}, geotagPhoto: bool,
                              │                   accuracyThreshold?, enforceArea? }
                              │      modes: { enumerator: bool, selfSubmission: bool } + override geoConfig per mode
                              │      └──< FormVersion (immutable, schema JSONB = JSON Schema)
                              │              └──< Submission
                              │                     data JSONB │ geom geometry(Point,4326)? │ lat/lng/accuracy
                              │                     status DRAFT|PENDING|APPROVED|REJECTED|REVISION
                              │                     mode ENUMERATOR|SELF │ submittedById String? (null=publik)
                              │                     areaCode String? (deteksi PostGIS)
                              │                     ├──< Attachment (foto: url, exif JSONB, geom?)
                              │                     └──< StatusLog (siapa, kapan, dari→ke, catatan)
                              └──< Assignment (userId × formId × wilayah)

AdministrativeArea (generalisasi SLSBoundary):
   level PROVINSI|KABUPATEN|KECAMATAN|DESA|SLS, code, name, parentCode,
   geom Unsupported("geometry(MultiPolygon,4326)") + GIST
```

Keputusan model:
- **Submission → FormVersion** (bukan Form) — form editable tanpa merusak data lama.
- **Attachment terpisah** (bukan kolom photoUrl) — multi-foto configurable.
- **Business dihapus**, jadi Project seed "Pendataan Usaha Digital". Register kanonik (entity dedup lintas kegiatan) = proyeksi dari submission approved, dibangun nanti saat kebutuhan nyata (pola ODK Entities). Jangan sekarang.

## Database

- JSONB untuk schema & data (menang vs EAV di Postgres modern) + GIN index pada `Submission.data`.
- **PostGIS wajib**: `geom` di Submission + AdministrativeArea, GIST, `ST_Contains` (deteksi wilayah), `ST_DWithin` (dedup), bbox (peta). Turf.js loop lama diganti; fallback Turf selama transisi boleh dipertahankan lalu dihapus.
- Kendala: proyek pakai `prisma db push` → extension + GIST + backfill via script SQL idempotent (`scripts/setup-postgis.ts`, jalan di entrypoint setelah db push, pakai `DIRECT_DATABASE_URL`).
- Docker: `postgres:14-alpine` → `postgis/postgis:14-3.5-alpine` (PG major sama, volume existing kompatibel).
- Prisma: `previewFeatures = ["postgresqlExtensions"]`, `extensions = [postgis]`, kolom `Unsupported("geometry(...)")`.
- Statistik dashboard: query agregat langsung; pre-aggregation nanti bila terbukti lambat.

## Form Engine — evaluasi & rekomendasi

| Kriteria | SurveyJS | rjsf (react-jsonschema-form) | Builder full custom |
|---|---|---|---|
| shadcn/ui | Tidak (CSS theming saja; override renderer = melawan framework) | **Ya, widget shadcn asli** via theme system | Ya |
| Format simpan | JSON proprietary (stabil, tapi bukan standar) | **JSON Schema (standar industri, tahan 10 thn)** | milik sendiri |
| Builder drag-drop | Ada (Survey Creator, **lisensi komersial** per-dev untuk production; Dashboard & PDF juga komersial) | Tidak ada — dibuat sendiri (ringan, karena target JSON Schema) | dibuat penuh (2–3 bln tersembunyi) |
| Validasi server | headless survey-core | **gratis dari JSON Schema (ajv)** | manual |
| Lock-in | sedang (renderer+builder) | **nol** (data), renderer swappable | nol tapi maintain selamanya |
| Conditional logic | kaya | terbatas (if/then/else, oneOf) — cukup untuk sensus | sesuai effort |

**Rekomendasi (kriteria user: maintainability 5–10 thn, kualitas UI setara Kinara/Menara): rjsf + widget shadcn + builder ringan custom.** Palet awal: text, textarea, number, select, radio, checkbox, date, foto — 80% kebutuhan pendataan; matrix/logic lanjutan menyusul (F5).

Apapun engine-nya: dibungkus kontrak modul `forms/` — `renderForm(schema, uiSchema, onSubmit)` + `validateAnswers(schema, data)` — supaya engine bisa diganti tanpa menyentuh modul lain.

## Arsitektur Backend

**Modular monolith Next.js** (bukan microservices, bukan hexagonal penuh):

```
src/
  modules/
    projects/      queries.ts, actions.ts, schema.ts, components/
    forms/         builder, versioning, publish action, kontrak engine
    submissions/   submit, review, export
    spatial/       detectArea, bbox, geom helpers — SATU-SATUNYA tempat $queryRaw PostGIS
    attachments/   StorageAdapter: LocalStorage | S3Storage
    auth/
  components/ui/   shadcn shared
  lib/             prisma, rate-limit, utils lintas-modul
```

- **Server Actions** untuk semua CRUD admin.
- **API Routes hanya 4**: submission publik (rate-limited, tanpa session), sync offline, upload file, data peta bbox.
- Zod di setiap trust boundary; validasi jawaban dinamis dari JSON Schema (ajv) — client & server satu sumber.
- Dependency inversion hanya 2 tempat: storage & form engine.
- Type-safety jujur: `Submission.data` runtime-defined — typed sampai envelope saja.
- Rate limiter: refactor `src/lib/rate-limit.ts` jadi factory `createRateLimiter(max, window, prefix)`.

## Frontend

- Route groups: `(admin)` dashboard/builder/review/peta · `(field)` PWA enumerator (satu-satunya area offline) · `(public)` `/isi/[projectSlug]/[formSlug]` super ringan tanpa provider global.
- Server Components default. Client islands: form renderer, peta MapLibre (`next/dynamic` `ssr:false`, mount setelah GPS ready), kamera, chart.
- Halaman publik: SSR shell instan → `useGeolocation` auto-request background → LocationPicker lazy (pin geser presisi) → submit.
- Peta admin: Kegiatan → Kuesioner → bbox fetch → marker → klik → panel (foto, jawaban read-only dirender dari schema versi terkait, metadata, StatusLog).

## Alur Data End-to-End

Admin buat Project → buat Form + geoConfig + mode → **Publish** (FormVersion immutable) → distribusi (Assignment / link publik) → pengisian (enumerator offline outbox / publik online) → POST: zod envelope + ajv answers vs versi + deteksi wilayah PostGIS + geom + foto → review queue (dedup spasial ditandai) → approve/reject/revisi + StatusLog → dashboard, tabel/export, peta.

## Migrasi

- Data `Business` existing → Submission milik Project seed "Pendataan Usaha Digital" (jawaban → `data` JSONB, koordinat → `geom`, foto → Attachment, dibuat FormVersion retroaktif yang cocok dengan field lama).
- `SLSBoundary` → `AdministrativeArea` level SLS (+ backfill geom PostGIS).
- Model `Business` **dihapus** setelah migrasi terverifikasi. Tanpa pipeline paralel permanen.
- App enumerator lama: freeze/read-only selama transisi, di-rewrite di F4.

## Roadmap Fase

| Fase | Isi | Nilai yang didapat |
|---|---|---|
| **F1 — Fondasi** | Schema baru (semua model di atas), PostGIS setup script, docker image swap, migrasi Business → project seed, modul `spatial/`. **Revisi (Jul 2026): `AdministrativeArea` digantikan model `Area` versioned (`WilkerstatVersion` + `AreaCorrespondence`) — master wilayah semesteran dari dump FRS-MFD; GIS service NestJS (`services/gis/`) di-bootstrap di fase ini. Migrasi `SLSBoundary` → `Area` versi 2024.1. `Submission` dapat kolom `wilkerstatVersionCode`.** | DB platform siap, deteksi wilayah instan |
| **F2 — Collect online** | Kontrak form engine + rjsf/shadcn renderer, halaman publik (GPS+pin+lazy map), submission API + rate limit, review queue dasar | Self-submission publik LIVE |
| **F3 — Output** | Dashboard per kegiatan, tabel filter/search/export CSV+GeoJSON, peta admin per kegiatan/kuesioner. **+ F3.5 GIS Tematik (Jul 2026): impor data tematik Excel/CSV via wizard, endpoint choropleth, halaman peta tematik drill-down `(admin)/peta-tematik`.** | Nilai penuh untuk stakeholder |
| **F4 — Enumerator** | Assignment, PWA offline outbox, validasi wilayah ketat, geotag foto wajib | Mode lapangan |
| **F5 — Builder maturity** | Builder drag-drop matang, conditional logic, tipe lanjutan | Admin mandiri penuh |
| **F6 — Penutupan V1 & hardening offline** | Hapus pipeline Business/SLSBoundary setelah audit migrasi, redirect/410 kompatibilitas satu release, pin FormVersion dan idempotency outbox, strict answer validation, serta E2E cold-relaunch offline | Satu pipeline produksi yang aman dan dapat dioperasikan |

Yang sengaja TIDAK dibangun: GraphQL, event sourcing, multi-tenant SaaS (single-tenant per instansi via Docker deploy terpisah). **Revisi (Jul 2026): "tanpa microservices" dilonggarkan menjadi satu service tambahan — GIS service NestJS (`services/gis/`, share DB yang sama) karena sistem eksternal akan mengonsumsi API wilkerstat/tematik (auth X-API-Key per sistem); selain itu tetap modular monolith Next.js.** Detail keputusan: `/Users/fachri/.claude/plans/role-context-abstract-kazoo.md` (grilling session Jul 2026).

## Keputusan terbuka (default saya bila tidak dijawab)

1. **Build vs adopt Kobo**: default **build SIGURA** (alasan di Verdict) — tapi kebutuhan pendataan mendesak SE2026 sebaiknya dicek dulu apakah bisa pakai Kobo sementara.
2. **Form engine**: default **rjsf + shadcn + builder ringan**.
3. **Migrasi**: default **migrasi penuh, hapus Business**.
4. **Offline**: default **hanya enumerator, di F4**; publik online-only.

## Verifikasi (per fase)

- F1: `EXPLAIN ANALYZE` ST_Contains → GIST scan; `bun run test:sls` diganti test terhadap `AdministrativeArea`; migrasi Business → count & spot-check koordinat/foto cocok.
- F2: e2e browser halaman publik — initial load tanpa chunk maplibre/form-engine; GPS → map muncul → pin geser → submit → Submission PENDING + geom + areaCode + Attachment; bypass client (POST langsung, jawaban invalid) → 400; rate limit → 429.
- F3: dashboard angka = query manual SQL; export CSV kolom flatten benar; peta klik marker → data versi form yang benar.
- F4: airplane mode → isi form → outbox tersimpan → online → sync → server terima; validasi wilayah menolak titik di luar assignment.
- F6: audit retirement read-only membuktikan parity Business/Submission dan SLSBoundary/Area sebelum transactional drop; cold relaunch offline tetap memakai snapshot versi terpin; publish versi baru tidak menggagalkan replay; unknown/inactive keys ditolak.
- Regression tiap fase: login, role, kegiatan existing tetap jalan.
