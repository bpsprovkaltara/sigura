# Desain Konsolidasi SIGURA ke Full Next.js

**Status:** Disetujui pada 2026-09-06  
**Sumber:** `../../../../../docs/MIGRASI-ARSITEKTUR-NEXTJS.md` di root workspace  
**Rencana eksekusi:** `../plans/2026-09-06-full-next-migration.md`

## Tujuan

SIGURA menjadi satu aplikasi Next.js 16.3.3 yang self-hosted di Node.js. NestJS
di `services/gis/` dipensiunkan setelah seluruh kontrak Area, Wilkerstat, dan
tematik tersedia melalui Route Handler Next, memiliki test parity, dan lolos
uji beban dengan data nyata.

Konsolidasi ini mengurangi dua runtime, proxy internal, duplikasi autentikasi,
dua konfigurasi Prisma, dua image aplikasi, dan dua jalur diagnosis. Ia tidak
menghapus boundary domain, keamanan, maupun persistence yang saat ini dijaga
service GIS.

## Bukan tujuan

- Tidak menghidupkan kembali model, route, komponen, IndexedDB, atau fallback V1.
- Tidak mengubah schema bisnis, format Wilkerstat, aturan rilis, atau hasil
  choropleth selama konsolidasi adapter.
- Tidak mengganti PostgreSQL/PostGIS, Redis, Prisma, NextAuth, MapLibre, rjsf,
  atau Dexie sebagai bagian dari pemindahan NestJS.
- Tidak menggabungkan migrasi package manager, framework backend, Prisma 7,
  dan Auth.js v5 dalam satu perubahan.
- Tidak mengubah URL internal browser `/api/gis/**`.

## Arsitektur target

```text
Browser SIGURA
  │ cookie session httpOnly
  ▼
/api/gis/** ────────────────┐
                            │
Konsumen eksternal          │
  │ X-API-Key               ├─► HTTP adapter tipis
  ▼                         │      │
/api/external/v1/gis/** ────┘      ▼
                              application/composition
                                      │
                         ┌────────────┴────────────┐
                         ▼                         ▼
                    core/domain              infrastructure
                                                   │
                                      PostgreSQL + PostGIS + Redis
```

### Trust boundary

1. `/api/gis/**` hanya untuk pengguna SIGURA. Semua request membaca session
   httpOnly; mutasi Wilkerstat/tematik mensyaratkan role `ADMIN`.
2. `/api/external/v1/gis/**` hanya untuk konsumen eksternal dan hanya menerima
   `X-API-Key`. Endpoint ini tidak menggunakan session sebagai fallback.
3. Route publik submission tetap boundary tersendiri dan tidak ikut kontrak
   API GIS.
4. API key disimpan sebagai SHA-256 pada `ApiClient.keyHash`; key kosong,
   tidak dikenal, atau nonaktif menghasilkan 401 tanpa detail diagnostik.
5. Browser tidak pernah menerima `GIS_API_KEY` atau secret lain.

### Arah dependensi

```text
app/ ─────────► application/composition ─────────► core/
presentation/ ─┘                    │
                                    └──► infrastructure/ ──► core/
```

- `core/` hanya boleh mengimpor `shared-kernel/` dan fungsi murni di
  `shared/utils/`.
- `app/` dan `presentation/` tidak mengimpor Prisma atau repository konkret.
- Raw SQL/PostGIS hanya berada di
  `src/infrastructure/database/repositories/spatial/`.
- Route Handler tidak berisi aturan bisnis; ia melakukan autentikasi,
  parsing/validasi, memanggil composition, dan memetakan hasil ke HTTP.
- Server Component membaca data langsung melalui composition. Ia tidak
  melakukan `fetch()` ke Route Handler aplikasi sendiri.
- React Query dipertahankan hanya untuk kebutuhan klien sejati seperti peta
  interaktif, polling, optimistic update, dan autocomplete.

## Strategi migrasi

Migrasi memakai pola strangler di bawah URL internal yang sama. Route spesifik
di `src/app/api/gis/**` menggantikan satu kelompok endpoint, sedangkan
`src/app/api/gis/[...path]/route.ts` tetap meneruskan endpoint yang belum
dipindah ke NestJS. Satu domain dianggap pindah hanya bila route Next, test
kontrak, integration test PostGIS, dan UI terkait sudah lulus.

Urutan domain:

1. Area read-only — risiko terendah dan membuktikan auth, cache header, serta
   GeoJSON.
2. Wilkerstat — versi, master, polygon, readiness, release, rollback, dan
   download file sumber.
3. Tematik — termasuk mengganti state dry-run in-memory dengan tabel sementara
   yang memiliki TTL.
4. API eksternal — adapter read-only berversi yang memakai API key.
5. Penghapusan proxy dan NestJS setelah semua konsumen dialihkan.

## Kontrak HTTP

Endpoint internal mempertahankan path dan payload yang dipakai
`src/lib/gis-client.ts`:

- `GET /api/gis/versions`
- `GET /api/gis/areas`, `/api/gis/areas/list`, `/api/gis/areas/geojson`
- seluruh `/api/gis/wilkerstat/**`
- seluruh `/api/gis/thematic/**`

Endpoint eksternal read-only memakai prefix `/api/external/v1/gis` dan
mempertahankan suffix, query, status, payload, content type, download header,
serta cache header yang setara. Mutasi admin tidak diekspos melalui boundary
eksternal.

Semua error domain menggunakan kode stabil (`VALIDATION`, `UNAUTHORIZED`,
`FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PAYLOAD_TOO_LARGE`, `INTERNAL`) dan
dipetakan terpusat. Response 5xx tidak mengandung stack, query, path lokal,
credential, atau isi file.

## Upload dan pekerjaan berat

Route GIS memakai runtime Node.js. Sebelum `request.formData()` dipanggil,
handler memeriksa `Content-Type` dan `Content-Length`; setelah parsing, setiap
`File.size`, total byte, jumlah part, archive entry, jumlah koordinat, dan
struktur geometri divalidasi kembali. Batas aktif tetap 20 MiB per file dan
50 MiB per paket polygon.

Import master, polygon, release Wilkerstat, dan import tematik tetap sinkron
selama benchmark membuktikan proses dapat berjalan di container 2 GiB tanpa
mengganggu request web. Gerbangnya:

- error request web selama import: 0;
- RSS container puncak: kurang dari 1.5 GiB;
- p95 request baca ringan selama import: kurang dari 2 detik;
- satu import data nyata selesai dalam 300 detik.

Bila salah satu gagal, penghapusan NestJS berhenti. Solusi background job
dirancang sebagai keputusan arsitektur baru; plan ini tidak menyisipkan queue
atau worker tanpa bukti kebutuhan.

## Data dan transaksi

- Schema Wilkerstat dan Area tetap versioned dan immutable sesuai `AGENTS.md`.
- Advisory lock, transaction options, constraint unik, GIST index, staging,
  release, rollback, dan correspondence dipertahankan byte-for-byte secara
  perilaku.
- State dry-run tematik tidak boleh berada di memory module Next. Model aditif
  `ThematicImportDraft` menyimpan rows, inferred columns, version, pembuat,
  `createdAt`, dan `expiresAt`; commit menghapus draft dalam transaksi.
- Cleanup draft kedaluwarsa dijalankan eksplisit melalui script operasional,
  bukan timer dalam proses web.
- Migrasi database diuji pada database PostGIS disposable dan tidak dijalankan
  destruktif pada development bersama atau production.

## Toolchain dan upgrade

Urutan sengaja berbeda dari dokumen lintas-repo karena target backend berubah:

1. Bun dipensiunkan sebagai package manager/runtime; pnpm 10.30.0 + Node.js
   menjadi satu toolchain.
2. Vitest 4.1.8 menghidupkan 11 unit test web dan test GIS yang ada.
3. NestJS dipindahkan ke Next tanpa upgrade Prisma/Auth.
4. Setelah hanya satu backend tersisa, Prisma 5.22 dinaikkan ke 7.8.
5. Setelah Prisma stabil, NextAuth v4 dinaikkan ke Auth.js v5.

Dengan urutan ini, kegagalan dapat diatribusikan ke satu perubahan besar saja.

## Deployment dan rollback

Selama masa migrasi, image Next dan GIS tetap dibangun. Setiap kelompok route
dapat dikembalikan ke catch-all proxy dengan menghapus route spesifik pada
deploy sebelumnya; tidak ada rollback schema untuk pemindahan Area/Wilkerstat.

NestJS baru boleh dihapus ketika:

- semua endpoint pada manifest kontrak berstatus `NEXT_PRIMARY`;
- tidak ada request ke container GIS dalam observasi minimal tujuh hari;
- semua konsumen eksternal sudah memakai `/api/external/v1/gis/**`;
- benchmark upload/import memenuhi batas di atas;
- readiness deployment tetap fail-closed;
- backup dan prosedur rollback aplikasi telah diuji.

## Definition of Done

- Satu aplikasi Next.js self-hosted menangani UI dan backend GIS.
- `services/gis/`, `GIS_URL`, `GIS_API_KEY`, proxy GIS, image GIS, dan dependency
  Nest/Express/class-validator tidak tersisa.
- Boundary session internal dan API-key eksternal terpisah dan diuji 401/403.
- Seluruh kontrak endpoint, transaksi PostGIS, upload limit, cache header, dan
  download header memiliki regression test.
- Struktur folder dan arah dependensi dijaga ESLint; legacy allowlist tidak
  bertambah dan berakhir nol untuk larangan yang dimigrasikan.
- Unit, integration, contract, lint, type-check, build, smoke browser, serta
  benchmark yang relevan lulus dan hasilnya dicatat.
- Dokumentasi, Docker, Compose, CI/CD, runbook, dan `AGENTS.md` mencerminkan
  runtime tunggal yang benar.
