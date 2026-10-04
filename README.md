# SIGURA — Platform Pengumpulan Data Spasial

SIGURA adalah platform internal BPS Provinsi Kalimantan Utara untuk kegiatan pengumpulan data spasial: admin membuat kuesioner berversi, enumerator bekerja lewat PWA offline berdasarkan assignment, responden publik mengisi online, dan reviewer memeriksa submission untuk dashboard, ekspor, serta peta tematik. URL deployment ditentukan operator melalui `NEXTAUTH_URL`; penggunaan repo privat ini tidak memberikan lisensi publik.

## Fitur

- Form JSON Schema/rjsf, conditional logic, dan `FormVersion` immutable.
- Jawaban JSONB dengan geometri PostGIS, attachment ber-geotag, dan audit `StatusLog`.
- Outbox Dexie per pengguna, snapshot form dan area, replay idempoten, serta cold relaunch offline.
- Master `WilkerstatVersion`/`Area`, registry impor berversi, readiness dan release wilayah.
- Pengelolaan kegiatan, anggota dan assignment, review, ekspor CSV/GeoJSON, peta submission dan tematik.
- Service GIS NestJS terpisah untuk registry, polygon, area dan konsumen API key.

## Teknologi

Versi resolved berasal dari kedua dokumen YAML di [pnpm-lock.yaml](pnpm-lock.yaml); Node dari [package.json](package.json), [.node-version](.node-version), dan Dockerfile.

| Area | Versi/kontrak |
|---|---|
| Runtime dan paket | Node `>=20.19.0 <21`; pnpm 12.6.0 |
| Web | Next.js 16.3.3; React/React DOM 19.2.8 |
| GIS | NestJS 10, workspace `services/gis` |
| Persistence | Prisma/client 5.22.0; PostgreSQL + PostGIS |
| Bahasa dan test | TypeScript 5.9.3; Vitest 4.1.8 |
| UI | Tailwind CSS 4.3.3, shadcn/Radix, Figtree, MapLibre GL 5 |
| Form dan state | rjsf 6/AJV 8, Zod, React Hook Form, TanStack Query 5, Zustand |
| Auth dan offline | NextAuth 4, bcrypt, Dexie 4, next-pwa; ioredis |

## Mulai cepat

Siapkan PostgreSQL/PostGIS dan Redis lokal terlebih dahulu. Langkah ini hanya untuk database development baru yang sengaja dipilih.

```bash
corepack enable
pnpm install --frozen-lockfile
cp .env.production.example .env
```

Edit `.env`: tambah `DATABASE_URL` untuk DB lokal, atur `REDIS_URL`, `NEXTAUTH_URL=http://localhost:3000`, `NEXTAUTH_SECRET` hasil `openssl rand -base64 32`, serta `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` untuk akun pertama. GIS lokal memakai `GIS_URL=http://localhost:4000` secara default. Nilai example bukan credential siap pakai.

```bash
pnpm exec prisma generate
pnpm db:push
pnpm setup:postgis
pnpm create:admin
pnpm dev:all
```

Web tersedia di `http://localhost:3000`, GIS di `http://localhost:4000`. `pnpm dev` menjalankan web saja; `pnpm dev:gis` menjalankan GIS saja. Master wilayah nyata harus dimuat dan dirilis melalui alur GIS sebelum pengumpulan berwilayah siap; setup tidak membuat data wilayah sintetis. Rincian, seluruh scripts, dan pengujian ada di [development](docs/development.md).

HTTPS development: [panduan HTTPS](docs/setup/https-setup.md). Service worker next-pwa dinonaktifkan pada `NODE_ENV=development`; pengujian outbox tidak menggantikan smoke PWA produksi.

## Deployment

[operations](docs/operations.md) menjelaskan Compose dan workflow self-hosted pada push `main`, koneksi langsung migrasi, backup, rollback, readiness wilayah, serta retirement V1. Entrypoint web menjalankan SQL runtime melalui `prisma db execute`, bukan `db:push`.

**Keterbatasan working tree:** Dockerfile dan entrypoint GIS merujuk migrasi `20260723000000_atomic_wilkerstat_import` yang tidak tersedia. Deployment seluruh stack perlu perbaikan runtime tersendiri sebelum dipakai; dokumentasi ini tidak menyatakan build/deploy berhasil.

## Kontribusi

Baca [AGENTS](AGENTS.md) dan [development](docs/development.md). Jaga pin versi form/wilayah, isolasi outbox per pengguna, RBAC kegiatan, dan boundary session/API key. Verifikasi proporsional terhadap perubahan; smoke browser web masih perlu dijalankan eksplisit.

## Keamanan

Jangan commit atau log secret, cookie, token, password, API key, atau data sensitif. Input divalidasi pada boundary; otorisasi per kegiatan/form/assignment tetap wajib setelah autentikasi. Browser memakai session; `GIS_API_KEY` hanya ditambahkan oleh server. SQL spasial harus parameterized pada adapter yang ditetapkan.

Kontak pelaporan keamanan: diisi operator — belum ditetapkan.

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md) | Aturan agent, invariant, verifikasi dan skill routing |
| [PRODUCT.md](PRODUCT.md) | Pengguna, konteks, kemampuan dan batas produk |
| [DESIGN.md](DESIGN.md) | Satu sumber token normatif dan karakter visual |
| [architecture](docs/architecture.md) | Struktur aktual, target refactor dan pagar lint |
| [api](docs/api.md) | Seluruh route web, GIS, auth dan kontrak submission |
| [database](docs/database.md) | Dua puluh model, enum, index, SQL runtime dan migrasi |
| [operations](docs/operations.md) | Deployment, backup/restore, rollback dan insiden |
| [development](docs/development.md) | Setup, commands, pengujian dan kontribusi |
| [HTTPS development](docs/setup/https-setup.md) | Sertifikat lokal, kamera/lokasi dan batas service worker |
| [Ikon PWA](docs/setup/pwa-icons-guide.md) | Manifest dan aset ikon |
| [GIS README](services/gis/README.md) | Paket NestJS dan pengujian yang diteruskan ke root |
| [Nginx README](nginx/README.md) | Reverse proxy SSL opsional yang belum diaktifkan |

Artefak historis desain dipindahkan ke [arsip standardisasi](../../00-notes/arsip/sigura/2026-10-04-standardisasi/docs/design.md). Spec/source WIP di working tree tetap milik penulisnya dan bukan kontrak runtime. Belum ada ADR yang dipelihara di repo.
