# Development SIGURA

## Prasyarat

Bun 1.3.14 (`packageManager`; pnpm/npm ditolak `preinstall`), PostgreSQL dengan PostGIS, Redis dan environment lokal. `bun --version` harus cocok dengan manifest. Lockfile `bun.lock`.

## Setup lokal

```bash
bun install --frozen-lockfile
cp .env.production.example .env
```

Development memakai PostgreSQL/PostGIS native di mesin lokal, tanpa Docker. Contoh macOS:

```bash
brew install postgresql@16 postgis
brew services start postgresql@16
createdb sigura_dev
```

Isi DATABASE_URL ke database development tersebut (mis. `postgresql://localhost:5432/sigura_dev`), REDIS_URL lokal, NEXTAUTH_URL=http://localhost:3000 dan NEXTAUTH_SECRET yang dibuat lewat `openssl rand -base64 32`. Isi ADMIN_EMAIL/PASSWORD/NAME untuk akun pertama; contoh file tidak berisi credential siap pakai.

```bash
bunx prisma generate
bun run db:push
bun run setup:postgis
bun run create:admin
bun run dev
```

Web tersedia di port 3000. db:push hanya database development yang sengaja dipilih. Impor master nyata lewat UI/alur GIS, cek readiness lalu release versi; jangan membuat area sintetis. Docker tidak dipakai untuk development maupun test. Dockerfile dan Compose hanya untuk deployment.

## Environment

[operations](operations.md#environment-variables) memetakan environment. HTTPS lokal ada di [setup](setup/https-setup.md).

## Scripts

Sumber [package.json](../package.json); semua script root:

| Script | Perintah manifest / makna |
|---|---|
| dev | `bun --bun next dev` |
| dev:https | `concurrently -k -n web,https -c blue,green "bun --bun next dev" "local-ssl-proxy --source 3001 --target 3000 --cert certs/localhost+3.pem --key certs/localhost+3-key.pem --hostname 0.0.0.0"` |
| build | `prisma generate && bun --bun next build --webpack` |
| start | `bun --bun next start` |
| lint | `eslint` |
| type-check | `tsc --noEmit` |
| test | `bun node_modules/vitest/vitest.mjs run`, vitest dipanggil sebagai file agar selalu berjalan di Bun |
| test:watch | `bun node_modules/vitest/vitest.mjs` |
| test:coverage | `bun node_modules/vitest/vitest.mjs run --coverage` |
| test:integration:setup | `prisma generate && bun tests/support/setup-integration-db.ts` |
| test:integration | `bun run test:integration:setup && bun node_modules/vitest/vitest.mjs run --config vitest.integration.config.ts` |
| db:seed | `bun prisma/seed.ts` |
| db:push | `prisma db push`, development saja |
| db:studio | `prisma studio` |
| setup:postgis | `bun scripts/setup-postgis.ts` |
| test:e2e:web | `playwright test`, smoke matriks peran di Chromium headless |
| test:detect | `bun scripts/test-detect-area.ts`, diagnostik DB |
| retire:v1 | `bun scripts/retire-v1.ts`, audit read-only tanpa flag |
| test:db | `bun scripts/test-db.ts`, diagnostik DB |
| create:admin | `bun scripts/create-admin.ts` |
| seed:bps-users | `bun scripts/seed-bps-users.ts` |

## Branching dan commit

Workflow deployment dipicu manual. CI berjalan pada pull request dan push main. Konvensi nama branch dan commit belum dipelihara — diisi operator. Jangan commit/push/merge tanpa instruksi. Jangan menimpa working tree orang lain.

## Alur menambah fitur

Langkah 1–6 di bawah berlaku untuk pola hexagonal: Wilkerstat, Areas, SQL spasial, serta projects, forms, review/query dan submit submission, users, ekspor, search, dan halaman lapangan. Tidak ada modul datar yang tersisa.

1. Baca working tree, schema dan kontrak test terbaru; tentukan invariant serta ownership.
2. Tambahkan test kontrak/perilaku yang gagal; core entity/port/use case mendahului adapter dan composition.
3. Bila perlu data baru, review SQL aditif dan schema; validasi pada PostGIS disposable.
4. Tambahkan adapter/composition; route/action melakukan auth, validasi dan pemetaan hasil; UI menerima data/endpoint.
5. Verifikasi versi pin, scope kegiatan, offline/idempotensi dan boundary auth; perbarui dokumen durabel.
6. Jalankan quality gate relevan dan review diff. Allowlist arsitektur kosong dan terkunci; jangan menambah pengecualian.

## Fitur baru — pilih pola

Ikuti pola domain yang sudah dipakai. Matriks lengkap ada di [Pola per domain](architecture.md#pola-per-domain).

- Bacaan area memakai session dan memanggil `areas()`. Lifecycle versi Wilkerstat dan impor/baca master (unggah, baris, batch, unduhan sumber) serta polygon (unggah, status, preview) di route Next `src/app/api/gis/versions` dan `src/app/api/gis/wilkerstat/**` lewat `wilkerstat()`.
- Projects, forms, review: Server Action `src/modules` (Zod) → composition → use case core → adapter Prisma, mengikuti [acuan migrasi](architecture.md#pola-per-domain).
- Submission yang menulis geometri: use case submit di core; titik PostGIS ditulis adapter spasial di dalam transaksi `createWithStatusLog`.
- Tematik (baca dan mutasi): route Next di `src/app/api/gis/thematic/**` dengan klien `src/lib/gis-client.ts`. Status saat ini ada di [Pola per domain](architecture.md#pola-per-domain).

Composition Next yang hidup: `areas()`, `thematic()`, `wilkerstat()`, `projects()`, `forms()`, `submissions()`, `users()`, dan `currentActor()`. ESLint menolak `@/lib/prisma` (import statis maupun `import()`) di `src/app`, `src/modules`, dan Server Action; allowlist di `eslint.legacy-allowlist.mjs` kosong dan terkunci di 0.

## Konvensi kode

TypeScript dan Next.js App Router. Core bebas framework/Prisma. App/presentation, `src/modules`, `src/lib`, dan Server Action tidak mengakses database konkret; `@/lib/prisma` hanya dipakai infrastruktur dan composition. Raw SQL spasial hanya di adapter spasial; SQL non-spasial berparameter boleh di adapter repository `src/infrastructure/database/repositories/` bila Prisma Client tidak cukup (mis. pencarian `data::text ILIKE` submission). Pertahankan function kecil, error eksplisit dan input immutable. Nama identifier runtime tidak diterjemahkan untuk dokumentasi. Komponen shadcn/Radix menggunakan token semantik [DESIGN](../DESIGN.md), bukan warna baru untuk menyesuaikan dokumen.

## Testing

```bash
bun run test
bun run lint
bun run type-check
bun run test:coverage
bun run build
```

Pilih checks sesuai perubahan. Untuk perubahan dokumentasi saja, periksa tautan relatif, heading yang sudah ada di file, kecocokan perintah dengan `package.json`, dan `git diff --check`. Full test atau build aplikasi tidak wajib. Unit Vitest menggunakan config root; integrasi memakai config terpisah.

Integration/E2E memerlukan TEST_DATABASE_URL PostgreSQL lokal tanpa query parameter/fragment dan TEST_DATABASE_DISPOSABLE=1. URL cukup menunjuk server; helper menurunkan `sigura_<slug>_test` dan `sigura_<slug>_migration_test` dari slug worktree lalu membuatnya bila belum ada, jadi worktree paralel tidak berbagi DB. DATABASE_URL aplikasi tidak pernah fallback. Rincian dan akun uji ada di [testing](testing.md).

```bash
cp .env.test.example .env.test   # isi USER
set -a; . ./.env.test; set +a
bun run test:integration
```

Test integrasi web (`tests/integration/`) memanggil route handler dan adapter Next asli. `useWebIntegrationDatabase()` di `tests/integration/web-database.ts` menimpa `DATABASE_URL` dan `DIRECT_DATABASE_URL` dengan `TEST_DATABASE_URL` yang lolos aturan di atas dan mematikan Redis, sebelum handler di-import dinamis. Session di-mock. Characterization test submit dan sync (`POST /api/submissions`, `/api/submissions/sync`) menjaga idempotensi, versi pin, mode, lokasi, wilayah, dan assignment pada use case submit di core:

```bash
bun run test:integration:setup
bun node_modules/vitest/vitest.mjs run --config vitest.integration.config.ts tests/integration/submissions.submit.integration.test.ts
```

Ganti contoh credential sesuai DB disposable. Test memodifikasi schema/data; jangan menunjuk DB development bersama/produksi. Kontrak mencakup release/readiness, transaksi/lock, batch superseded, migrasi dan auth HTTP GIS.

Target coverage >=80% untuk lines/functions/statements kode baru/berubah; config Vitest saat ini tidak mengaktifkan gate global. E2E web Playwright (`bun run test:e2e:web`) baru mencakup smoke matriks peran; lihat [testing](testing.md#e2e-web). Smoke eksplisit untuk publish, lapangan offline→online/cold relaunch, review, ekspor dan peta; jangan menyatakan test browser lulus tanpa menjalankannya.

## Debugging

- Session GIS 401: cek session internal dan konfigurasi NextAuth.
- Form lama ditolak setelah publish: periksa snapshot/ID versi pin; jangan retarget submission.
- Sync conflict: periksa clientSubmissionId dan formVersionId; konflik non-retryable bukan network retry.
- Publish/kegiatan/form CONFLICT ("Versi baru saja dipublish, muat ulang", "Slug sudah dipakai…"): request lain menulis lebih dulu; constraint unik DB dipetakan ke pesan domain, bukan 500.
- Review CONFLICT "Submission ini sudah direview": update status bersyarat `fromStatus`; reviewer kedua yang bersamaan ditolak tanpa StatusLog ganda.
- Registry belum ready: periksa slot master/polygon/hash versi yang sama; jangan bypass gate.

## Kontribusi

PR menjelaskan trigger, hasil, checks aktual dan keterbatasan. Jaga perubahan orang lain, immutable form/wilayah, owner outbox dan trust boundary. Reviu independen sebelum serah terima; bila sesi berjalan di herdr, reviu lewat annotator dan tangani `request_changes` atau `reject` sebelum melanjutkan. [AGENTS](../AGENTS.md#verifikasi) merinci matriks minimum.
