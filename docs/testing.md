# Testing

Standar workspace ada di `TESTING.md` (§2–§5). Dokumen ini mencatat penerapannya di sigura.

## Database uji

| Variabel | Isi |
|---|---|
| `TEST_DATABASE_URL` | Server PostgreSQL/PostGIS lokal, tanpa nama database, query, atau fragment |
| `TEST_DATABASE_DISPOSABLE` | Wajib `1` sebelum helper mengubah schema |
| `TEST_DB_SLUG` | Opsional, menimpa slug worktree |

Helper `services/gis/test/integration-database.ts` menurunkan nama dari slug worktree: `main` di checkout utama, `snake(basename)` di `.claude/worktrees/<nama>`.

| Database | Nama |
|---|---|
| Integrasi | `sigura_<slug>_test` |
| Kontrak migrasi Wilkerstat | `sigura_<slug>_migration_test` |

Keduanya dibuat bila belum ada, lewat database `postgres` di server yang sama. Nama harus cocok `^[a-z0-9_]+_test$` dan maksimal 53 karakter. URL yang masih menyebut nama database tetap dipakai apa adanya. `DATABASE_URL` dan `DIRECT_DATABASE_URL` aplikasi tidak pernah menjadi fallback.

Tes paritas tematik (`thematic-datasets`, `thematic-reads`, `thematic-mutations`), lifecycle Wilkerstat (`wilkerstat-lifecycle`), dan impor master (`wilkerstat-master`) memanggil handler Next dengan `Request` asli, memalsukan session NextAuth, dan membandingkan respons dengan service Nest pada database PostGIS disposable yang sama. Handler mutasi menolak 401/403 sebelum membaca badan. Unggahan master menolak Content-Length > 20MB dan Content-Type selain multipart sebelum `formData()`. File hash yang sama dilaporkan `alreadyApplied`; impor ulang file berbeda men-supersede batch lama. Impor concurrent pada slot current yang sama ditolak 409 lewat POST. `wilkerstat-lifecycle` menguji advisory lock lewat rollback saat kunci dipegang koneksi lain. Registry Nest (`wilkerstat-registry.integration.spec.ts`) tetap menguji readiness, transaksi rilis (termasuk Area hasil materialisasi), dan indeks unik slot concurrent.

Setup (`bun run test:integration:setup`) menjalankan `prisma db push` dan SQL registry pada setiap run. Belum ada templat `_tmpl_test`.

```bash
cp .env.test.example .env.test   # isi USER
set -a; . ./.env.test; set +a
bun run test:integration
bun run test:e2e
```

CI memakai `postgis/postgis:16-3.5` dan `TEST_DATABASE_URL` tanpa nama database, sehingga run CI memakai `sigura_main_test`.

`docker-compose.yml` memakai PostGIS 16 (`imresamu/postgis:16-3.5-alpine`), sama major dengan CI. Data PG14 lama disalin sekali lewat dump/restore; lihat [upgrade PostGIS 16](operations.md#upgrade-postgis-14-ke-16).

## Akun uji

Sumber tunggal: `prisma/test-accounts.ts`. Sandi semua akun `TEST_PASSWORD=Test1234!`; ini bukan rahasia.

| Email | Peran | Aktif | Kegunaan |
|---|---|---|---|
| `admin@test.local` | ADMIN | ya | Admin |
| `supervisor@test.local` | SUPERVISOR | ya | Supervisor |
| `enumerator@test.local` | ENUMERATOR | ya | Enumerator |
| `pegawai2@test.local` | ENUMERATOR | ya | Isolasi: peran sama dengan `enumerator` |
| `nonaktif@test.local` | ENUMERATOR | tidak | Login harus ditolak |
| `tanpaunit@test.local` | ENUMERATOR | ya | Tanpa keanggotaan proyek |

sigura membatasi data lewat `ProjectMember` dan `Assignment`, bukan unit. Seed belum membuat proyek, jadi `pegawai2` dan `tanpaunit` belum berbeda dari `enumerator` sampai ada fixture proyek.

## E2E web

```bash
set -a; . ./.env.test; set +a
bunx playwright install chromium   # sekali per mesin
bun run test:e2e:web
E2E_SKIP_BUILD=1 bun run test:e2e:web   # pakai .next yang sudah ada
```

`playwright.config.ts` menjalankan `next start` di port bebas (`reuseExistingServer: false`). Sebelum server start, setup integrasi dan `prisma/seed.ts` dijalankan ke `sigura_<slug>_e2e_test`, terpisah dari DB integrasi worktree yang sama. Lalu `bun run build`, kecuali `E2E_SKIP_BUILD=1`. `NEXTAUTH_SECRET` acak per run, Redis tidak dipakai, service worker PWA diblokir. Service GIS tidak dijalankan; log server `Unable to connect` dari halaman yang memanggil GIS itu wajar.

- `e2e/auth.setup.ts` login lewat UI sekali per akun aktif dan menyimpan `storageState` di `e2e/.auth/` (gitignored).
- `e2e/role-matrix.spec.ts` membuka halaman utama tiap akun (`homeForRole`), lalu satu halaman peran lain yang harus dikembalikan ke halaman utama oleh `proxy.ts`:

| Akun | Halaman utama | Halaman peran lain |
|---|---|---|
| `admin` | `/kegiatan` | tidak ada (ADMIN boleh semua) |
| `supervisor` | `/peta-tematik` | `/kegiatan` |
| `enumerator`, `pegawai2`, `tanpaunit` | `/lapangan` (belum ada form) | `/wilkerstat` |

- `nonaktif` ditolak dengan pesan "Akun Anda tidak aktif".

`test:e2e:web` berjalan lewat `scripts/browser-slot.sh`, yang mengambil satu browser slot mesin (`TESTING.md` §5e) dan langsung menjalankan perintah bila `CI` terpasang. Slot yang sedang dipakai membuat perintah menunggu, lalu keluar dengan kode 75 tanpa menyalakan browser. Di lokal, `with-browser-slot` harus ada di `PATH` (`python3 ../../setup/machine-sync.py apply --only local-bin-links`). Worker lokal diambil dari `PW_WORKERS` (anggaran mesin, default 2) dan run dibatasi `globalTimeout` 45 menit. Sub-agent tidak menjalankan lane ini; gate menjalankannya sekali. `test:e2e` (tanpa `:web`) adalah suite API di Vitest tanpa browser dan tidak memakai slot.

Chromium headless. Trace, screenshot, dan video hanya disimpan saat gagal (`test-results/`). Job CI `e2e-web` memakai `postgis/postgis:16-3.5` dan mengunggah `test-results/` serta `playwright-report/` sebagai artefak `e2e-trace` bila gagal.

## Profil lane

Sigura adalah app Next.js full stack dengan service NestJS GIS (`TESTING.md` §9). Bobot utama test ada di tier unit dan integration, termasuk suite API GIS terhadap PostGIS uji. Lane browser hanya untuk smoke matriks peran dengan axe dan beberapa journey UI. Test baru untuk logika atau otorisasi masuk ke tier integration, bukan ke E2E web.

## Seed dev

```bash
bun run db:seed
```

Seed membaca `DATABASE_URL`, idempoten, dan mengembalikan akun ke keadaan fixture. Seed menolak bila `NODE_ENV=production`, host bukan localhost/127.0.0.1/[::1] (termasuk override `?host=`), atau nama DB bukan `sigura`, `*_dev`, `*_test`. Admin produksi tetap dibuat lewat `bun run create:admin` dari environment.

Guard dan isi fixture diuji di `tests/test-accounts.test.ts`.
