# Testing

Standar workspace ada di `TESTING.md` (§2–§4). Dokumen ini mencatat penerapannya di sigura.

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

Keduanya dibuat bila belum ada, lewat database `postgres` di server yang sama. Nama harus cocok `^[a-z0-9_]+_test$` dan maksimal 53 karakter. URL yang masih menyebut nama database tetap dipakai apa adanya. DATABASE_URL aplikasi tidak pernah menjadi fallback.

Setup (`bun run test:integration:setup`) menjalankan `prisma db push` dan SQL registry pada setiap run. Belum ada templat `_tmpl_test`.

```bash
cp .env.test.example .env.test   # isi USER
set -a; . ./.env.test; set +a
bun run test:integration
bun run test:e2e
```

CI memakai `postgis/postgis:16-3.5` dan `TEST_DATABASE_URL` tanpa nama database, sehingga run CI memakai `sigura_main_test`.

`docker-compose.yml` masih PostGIS 14: volume `postgres_data` produksi berisi data PG14, jadi naik ke PG16 butuh dump/restore terkontrol, bukan ganti image.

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

## Seed dev

```bash
bun run db:seed
```

Seed membaca `DATABASE_URL`, idempoten, dan mengembalikan akun ke keadaan fixture. Seed menolak bila `NODE_ENV=production`, host bukan localhost/127.0.0.1/[::1] (termasuk override `?host=`), atau nama DB bukan `sigura`, `*_dev`, `*_test`. Admin produksi tetap dibuat lewat `bun run create:admin` dari environment.

Guard dan isi fixture diuji di `tests/test-accounts.test.ts`.
