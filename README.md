# SIGURA

SIGURA adalah platform pengumpulan data spasial generik. Admin membuat kegiatan dan kuesioner berversi; enumerator mengumpulkan data secara offline berdasarkan assignment wilayah; responden publik dapat mengisi secara online; reviewer memeriksa submission sebelum data digunakan pada dashboard, ekspor, dan peta tematik.

## Kapabilitas utama

- Form dinamis berbasis JSON Schema dengan `FormVersion` immutable dan conditional logic.
- Submission JSONB bergeometri PostGIS, attachment ber-geotag, serta audit `StatusLog`.
- PWA lapangan dengan outbox Dexie, assignment enumerator, dan validasi wilayah.
- Master wilayah `WilkerstatVersion`/`Area` yang versioned serta GIS service untuk integrasi eksternal.
- Dashboard kegiatan, review queue, ekspor CSV/GeoJSON, dan peta submission/tematik.

## Pengembangan lokal

Prasyarat: Bun, PostgreSQL dengan PostGIS, dan konfigurasi environment dari `.env.example`.

```bash
bun install
bun run db:push
bun run setup:postgis
bun run create:admin
bun run dev
```

Jalankan pemeriksaan sebelum mengirim perubahan:

```bash
bun test
bun run lint
bunx tsc --noEmit
bun run build
```

## Arsitektur ringkas

```text
Project -> Form -> FormVersion -> Submission -> Attachment
                                      |
                                      +--------> StatusLog

WilkerstatVersion -> Area -> Assignment
```

- Aplikasi utama: Next.js 16, React 19, Bun, Prisma, PostgreSQL/PostGIS.
- Offline enumerator: satu outbox Dexie; payload dipin ke versi form saat pengisian.
- Query spasial mentah hanya berada di modul spatial.
- `services/gis/` adalah satu-satunya service tambahan dan berbagi database yang sama.

Keputusan lengkap dan roadmap tersedia di [plans/ARSITEKTUR_SIGURA_V2.md](plans/ARSITEKTUR_SIGURA_V2.md). Dokumentasi operasional tersedia di [docs/](docs/).

## Deployment dan master wilayah

`scripts/quick-deploy.sh` membangun container dan memverifikasi bahwa sedikitnya satu `WilkerstatVersion` berstatus `ACTIVE` memiliki data `Area`. Deployment tidak mengimpor boundary lama secara otomatis. Master wilayah harus dimuat terlebih dahulu melalui workflow impor GIS yang disetujui.

Retirement objek database V1 selalu diawali audit read-only:

```bash
bun scripts/retire-v1.ts
```

Mode apply tidak boleh dijalankan sebagai bagian deployment biasa. Cutover memerlukan maintenance window, persetujuan operator, backup yang sudah diuji dapat dipulihkan, dan parameter konfirmasi yang dijelaskan di [docs/deployment/V1_RETIREMENT.md](docs/deployment/V1_RETIREMENT.md).

## Keamanan

- Jangan commit secret; gunakan environment variable atau secret manager.
- Validasi input di seluruh boundary API dan gunakan query berparameter.
- Tinjau `git diff` dan jalankan dependency audit sebelum push.
- Networked tools bersifat read-only kecuali tindakan eksternal disetujui secara eksplisit.
