# SIGURA — Platform Pengumpulan Data Spasial

SIGURA adalah platform internal BPS Provinsi Kalimantan Utara untuk kegiatan pengumpulan data spasial: admin membuat kuesioner berversi, enumerator bekerja lewat PWA offline berdasarkan assignment, responden publik mengisi online, dan reviewer memeriksa submission untuk dashboard, ekspor, serta peta tematik. URL deployment ditentukan operator melalui `NEXTAUTH_URL`; penggunaan repo privat ini tidak memberikan lisensi publik.

## Fitur

- Form JSON Schema/rjsf, conditional logic, dan `FormVersion` immutable.
- Jawaban JSONB dengan geometri PostGIS, attachment ber-geotag, dan audit `StatusLog`.
- Outbox Dexie per pengguna, snapshot form dan area, replay idempoten, serta cold relaunch offline.
- Master `WilkerstatVersion`/`Area`, registry impor berversi, readiness dan release wilayah.
- Pengelolaan kegiatan, anggota dan assignment, review, ekspor CSV/GeoJSON, peta submission dan tematik.
- Route GIS Next.js untuk impor, preview, area, dan peta tematik.

## Teknologi

Versi resolved berasal dari [bun.lock](bun.lock); Bun dari [package.json](package.json) (`engines.bun`) dan Dockerfile (`oven/bun`).

| Area | Versi/kontrak |
|---|---|
| Runtime dan paket | Bun 1.3.14 (`packageManager`, `engines.bun >=1.3.14`) |
| Web | Next.js 16.3.3; React/React DOM 19.2.8 |
| Persistence | Prisma/client 5.22.0; PostgreSQL + PostGIS |
| Bahasa dan test | TypeScript 5.9.3; Vitest 4.1.8 |
| UI | Tailwind CSS 4.3.3, shadcn/Radix, Figtree, MapLibre GL 5 |
| Form dan state | rjsf 6/AJV 8, Zod, React Hook Form, TanStack Query 5, Zustand |
| Auth dan offline | NextAuth 4, bcrypt, Dexie 4, next-pwa; ioredis |

## Mulai cepat

Siapkan PostgreSQL/PostGIS dan Redis lokal terlebih dahulu. Langkah ini hanya untuk database development baru yang sengaja dipilih.

```bash
bun install --frozen-lockfile
cp .env.production.example .env
```

Edit `.env`: tambah `DATABASE_URL` untuk DB lokal, atur `REDIS_URL`, `NEXTAUTH_URL=http://localhost:3000`, `NEXTAUTH_SECRET` hasil `openssl rand -base64 32`, serta `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` untuk akun pertama. Nilai example bukan credential siap pakai.

```bash
bunx prisma generate
bun run db:push
bun run setup:postgis
bun run create:admin
bun run dev
```

SIGURA tersedia di `http://localhost:3000`. Master wilayah nyata harus dimuat dan dirilis melalui alur GIS sebelum pengumpulan berwilayah siap; setup tidak membuat data wilayah sintetis. Rincian, seluruh scripts, dan pengujian ada di [development](docs/development.md).

HTTPS development: [panduan HTTPS](docs/setup/https-setup.md). Service worker next-pwa dinonaktifkan pada `NODE_ENV=development`; pengujian outbox tidak menggantikan smoke PWA produksi.

## Deployment

[operations](docs/operations.md) menjelaskan Coolify, Compose, dan workflow self-hosted manual, koneksi langsung migrasi, backup, rollback, readiness wilayah, serta retirement V1. Entrypoint web menjalankan SQL runtime melalui `prisma db execute`, bukan `db:push`.

Entrypoint web menerapkan SQL 20260719 lalu 20260725. Gate wilayah ACTIVE ber-Area tetap fail-closed di workflow deployment.

## Kontribusi

Baca [AGENTS](AGENTS.md) dan [development](docs/development.md). Jaga pin versi form/wilayah, isolasi outbox per pengguna, RBAC kegiatan, dan boundary session. Verifikasi proporsional terhadap perubahan; smoke browser web masih perlu dijalankan eksplisit.

## Keamanan

Jangan commit atau log secret, cookie, token, password, API key, atau data sensitif. Input divalidasi pada boundary; otorisasi per kegiatan/form/assignment tetap wajib setelah autentikasi. Route GIS memakai session NextAuth. SQL spasial harus parameterized pada adapter yang ditetapkan.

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
| [testing](docs/testing.md) | DB uji per worktree dan akun uji |
| [HTTPS development](docs/setup/https-setup.md) | Sertifikat lokal, kamera/lokasi dan batas service worker |
| [Ikon PWA](docs/setup/pwa-icons-guide.md) | Manifest dan aset ikon |
| [Nginx README](nginx/README.md) | Reverse proxy SSL opsional yang belum diaktifkan |

Artefak sesi tidak di-commit. Perubahan yang belum di-commit bukan kontrak runtime. Belum ada ADR yang dipelihara di repo.
