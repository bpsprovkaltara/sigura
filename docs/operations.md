# Operasi SIGURA

## Environment

Compose menyediakan db PostgreSQL/PostGIS, PgBouncer transaction pooling, Redis, app Next dan GIS Nest. Web host :3000; DB host :5433, PgBouncer :6432, Redis :6378. GIS :4000 hanya pada network internal, tidak diekspos host. Nginx masih dikomentari dan opsional.

Deployment workflow bernama Deploy to WSL2 memakai self-hosted runner pada push main atau workflow_dispatch. URL publik berasal NEXTAUTH_URL (Compose mempunyai default sigura.backstack.my.id); hostname runner, staging dan penanggung jawab belum dipelihara — diisi operator. Development tanpa Docker dijelaskan di [development](development.md).

## Environment variables

Jangan membaca/menampilkan .env lokal atau mencatat credential pada log. [Example produksi](../.env.production.example) memuat nama/placeholder; Compose dan source menentukan pemakaian aktual.

| Nama | Kontrak |
|---|---|
| POSTGRES_PASSWORD | Wajib Compose, tanpa fallback credential |
| DATABASE_URL | Prisma runtime; app ke PgBouncer, GIS ke DB langsung |
| DIRECT_DATABASE_URL | Dipakai SQL migrasi web dan client Prisma khusus GIS di Next; melewati pooler bila terkonfigurasi, dengan `DATABASE_URL` sebagai fallback |
| REDIS_URL | ioredis/rate limit; Compose redis:6379 |
| NEXTAUTH_URL | Origin web publik/session; set ke URL deployment nyata |
| NEXTAUTH_SECRET | Wajib app/GIS; buat `openssl rand -base64 32` |
| GIS_URL | Tujuan proxy server; Compose http://gis:4000, lokal http://localhost:4000 |
| GIS_API_KEY | Server proxy opsional; endpoint API key tetap memerlukan ApiClient aktif |
| ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME | Bootstrap admin dari script; bukan credential default |
| DATABASE_CONNECTION_LIMIT, DATABASE_POOL_TIMEOUT | Konfigurasi pooling app yang diberikan Compose |
| PORT, NODE_ENV | GIS 4000, app 3000/production |
| TEST_DATABASE_URL, TEST_DATABASE_DISPOSABLE | Khusus test disposable; dilarang produksi |

Workflow memasok POSTGRES_PASSWORD, NEXTAUTH_URL, NEXTAUTH_SECRET, GIS_API_KEY, ADMIN_EMAIL/PASSWORD sebagai secrets dan ADMIN_NAME sebagai vars. Read consumer GIS menggunakan hash key dalam DB; nilai environment saja tidak mendaftarkan ApiClient.

## Build dan image

Dockerfile web: `oven/bun:1.3.14-alpine`, `bun install --frozen-lockfile` workspace, prisma generate, Next build webpack, standalone runner non-root dengan public/static, node_modules dan scripts operasional. Upload disimpan volume uploads_data; DB postgres16_data (PG14 lama: postgres_data, dipertahankan untuk rollback); Redis redis_data. Tidak ada HEALTHCHECK image app khusus; workflow memeriksa HTTP dan Compose memeriksa DB/Redis.

Image GIS menyalin `src/` root, `tsconfig.json` root, dan `services/gis/tsconfig.json`, lalu menjalankan `bun run src/main.ts` dari `services/gis/`. Entrypoint GIS hanya menunggu database dengan `SELECT 1`. Entrypoint web tetap satu-satunya yang menjalankan SQL 20260719 dan 20260725. Jangan menambah file migrasi fiktif.

## Deploy procedure

```mermaid
flowchart TD
  A["Review source + backup restore-tested"] --> B["Self-hosted: build dan start Compose"]
  B --> C["Entrypoint: SQL runtime langsung ke DB"]
  C --> D["Gate ACTIVE Wilkerstat + Area"]
  D --> E["Bootstrap admin / seed BPS"]
  E --> F["Probe HTTP dan smoke alur"]
  D -->|"gagal"| G["Hentikan handoff, perbaiki master"]
```

Alur ini adalah kontrak workflow. Standardisasi docs tidak menjalankan deployment.

1. Operator memeriksa source/release, secret, volume, kapasitas dan backup yang bisa dipulihkan. Workflow backup memakai continue-on-error; keberadaan step itu tidak membuktikan backup valid.
2. Push main atau workflow_dispatch menjalankan checkout, pembuatan environment secret, backup, down, build --no-cache, lalu up.
3. Entrypoint web retry hingga 30 kali dengan jeda 2 detik: SQL 20260719 lalu registry 20260725 memakai DIRECT_DATABASE_URL, tidak schema push. Seed BPS nonfatal (hanya bila `BPS_USERNAMES_FILE` menunjuk berkas yang ada) kemudian `bun server.js`. Compose menjalankan GIS setelah healthcheck app pada `/api/auth/providers`, jadi GIS start sesudah proses web menggantikan entrypoint. Entrypoint GIS tidak memutar migrasi; ia menunggu database lalu start.
4. Workflow memeriksa DB dan environment, mengulang SQL 20260719, lalu query minimal satu versi ACTIVE dan Area pada versi ACTIVE. Gate wajib fail-closed; import/release master dilakukan lewat workflow GIS yang disetujui, tidak otomatis deployment.
5. Workflow membuat admin bila belum ada, seed BPS, dan memeriksa /api/auth/providers hingga 10 kali sebelum cleanup image. Tanpa `BPS_USERNAMES_FILE`, seed BPS di production dilewati; daftar username asli tidak ada di image. Untuk menambah akun BPS, operator menyalin daftar dari luar repo lalu menjalankan seed sekali:

   ```bash
   docker compose cp bps_username.txt app:/tmp/bps_username.txt
   docker compose exec -T -e BPS_USERNAMES_FILE=/tmp/bps_username.txt -e BPS_USER_PASSWORD app bun ./scripts/seed-bps-users.ts
   ```

   `BPS_USER_PASSWORD` (minimal 12 karakter) diambil dari shell operator, bukan dari repo.
6. Operator melakukan smoke login/publish/pengisian/review/ekspor/peta. Keberhasilan probe HTTP bukan seluruh fitur lulus.

Perintah observasi setelah deployment:
```bash
docker compose ps
docker compose logs --tail=50 app gis
docker compose exec -T db pg_isready -U sigura -d sigura_production
curl -fsS http://localhost:3000/api/auth/providers
docker compose exec -T db psql -U sigura -d sigura_production -Atc 'SELECT count(*) FROM "Area" a JOIN "WilkerstatVersion" v ON v.id=a."versionId" WHERE v.status=$$ACTIVE$$;'
```

Untuk operator yang menerapkan SQL web secara manual setelah review/backup pada database yang sudah mempunyai baseline V2:
```bash
docker compose exec -T app sh -c 'DATABASE_URL="$DIRECT_DATABASE_URL" ./node_modules/.bin/prisma db execute --schema=prisma/schema.prisma --file=prisma/migrations/20260719000000_submission_idempotency_v1_retirement/migration.sql'
docker compose exec -T app sh -c 'DATABASE_URL="$DIRECT_DATABASE_URL" ./node_modules/.bin/prisma db execute --schema=prisma/schema.prisma --file=prisma/migrations/20260725000000_wilkerstat_master_registry/migration.sql'
```

Migrasi historis bukan bootstrap lengkap. Untuk database yang benar-benar kosong, entrypoint web menerapkan `prisma/bootstrap/baseline.sql` (snapshot `prisma/schema.prisma`) plus `scripts/setup-postgis.ts` sekali saja; database yang sudah punya tabel `Submission` dilewati. Saat schema berubah, regenerasi baseline dengan `bun --bun prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > prisma/bootstrap/baseline.sql`. Rincian [database](database.md#migrations).

## Health check dan monitoring

Pantau status container, error entrypoint, HTTP NextAuth providers, koneksi DB/Redis, kesiapan master dan log sync/review. Hindari token, credential dan jawaban sensitif pada log. Alerting, dashboard observability, retensi log dan jadwal on-call belum dipelihara — diisi operator.

## Backup dan restore

Database dan uploads harus dipulihkan bersama. Workflow menyimpan backup_*.sql dan hanya mempertahankan lima backup nonkosong; ia tidak menguji restore. Operator menetapkan lokasi aman di luar container/workspace ephemeral, retensi dan enkripsi; kebijakan tersebut belum dipelihara — diisi operator.

```bash
docker compose exec -T db pg_dump -U sigura sigura_production > backup.sql
```

Uji restore pada instance disposable terpisah, cocokkan jumlah/constraint/version/attachments dan checksum backup. Restore produksi hanya oleh operator pada maintenance window setelah menghentikan mutasi, menggunakan koneksi target yang sudah diverifikasi. make backup-db/restore-db adalah wrapper legacy; jangan menjalankannya dari agent tanpa instruksi operator.

### Upgrade PostGIS 14 ke 16

Compose memakai `imresamu/postgis:16-3.5-alpine` dengan volume baru `postgres16_data`. Data PG14 di volume `postgres_data` tidak bisa dibaca PG16, jadi deploy menyalinnya sekali lewat `scripts/upgrade-postgis-16.sh` (step "Upgrade PostGIS 14 to 16" di `deploy.yml`, setelah `down` dan sebelum `up`):

1. Bila volume `sigura_postgres16_data` sudah ada, script berhenti tanpa perubahan. Bila `sigura_postgres_data` tidak ditemukan, script **gagal** (fail-closed) agar nama project yang keliru tidak menghasilkan database kosong; instalasi baru diizinkan hanya dengan `ALLOW_EMPTY_PG16=1`.
2. Script menyalakan container PG14 sementara dari `sigura_postgres_data` dan menjalankan `pg_dump -Fc` ke `~/sigura-backups/pre_postgis16_<waktu>.dump` di runner, ditambah role global (`pg_dumpall --globals-only`) ke `<dump>.globals.sql`. Jumlah baris setiap tabel dicatat ke `<dump>.counts.old`.
3. Service `db` PG16 dinyalakan dan menunggu init selesai. `sigura_production` dibuat ulang kosong dari `template0`, role global diterapkan, lalu `pg_restore --exit-on-error` dijalankan. Ekstensi PostGIS ikut dipulihkan dari dump.
4. Jumlah baris target (`<dump>.counts.new`) wajib sama persis dengan sumber. Script lalu mencetak `server_version` dan `postgis_full_version()`.
5. Bila gagal, container dan volume PG16 setengah jadi dihapus. Volume PG14 tetap utuh, dan deploy berikutnya mengulang dari awal.

Sesudah step itu deploy berjalan seperti biasa: app start, entrypoint melewati bootstrap karena tabel `Submission` sudah ada, lalu gate Wilkerstat ACTIVE + Area harus lulus.

Operator, sebelum merge PR upgrade:

- Pilih maintenance window; aplikasi mati sejak `docker compose down` sampai restore selesai.
- Pastikan disk runner cukup untuk dump dan volume baru (sekitar 2× ukuran data).
- Periksa role yang ada (read-only): `docker exec sigura-db psql -U sigura -Atc '\du'`. Role selain `sigura` disalin lewat `globals.sql`.
- Sesudah deploy sehat, smoke login, peta, dan ekspor. Simpan dump di lokasi aman di luar runner.

Rollback: revert commit upgrade (Compose kembali ke `imresamu/postgis:14-3.5-alpine` + `postgres_data`), lalu deploy. Data yang ditulis setelah upgrade hanya ada di PG16; ekspor dulu sebelum rollback. Sebelum upgrade diterapkan ulang setelah rollback, ekspor data yang perlu dari PG16 lalu hapus atau ganti nama `sigura_postgres16_data`. Jika tidak, script melihat volume itu sudah ada, melewati penyalinan, dan PG16 berjalan dengan snapshot lama sehingga tulisan selama rollback hilang. Hapus `sigura_postgres_data` hanya setelah PG16 terbukti stabil, dengan keputusan operator.

## Rollback

Catat commit/image sebelum deploy. Hentikan mutasi dan pilih image/source sebelumnya yang kompatibel dengan SQL aditif; jangan membatalkan data baru dengan drop/reset schema. Restore backup hanya jika forward fix/rollback aplikasi tidak cukup, dan restore uploads serta versi data secara konsisten. Perintah rollback otomatis dan RPO/RTO belum dipelihara — diisi operator.

### Retirement V1

`bun run retire:v1` tanpa flag melakukan audit read-only. Mode --apply berada di luar deployment/CI dan hanya operator berwenang setelah maintenance window, backup nonkosong valid serta restore test. Gate script memerlukan --confirm=RETIRE_SIGURA_V1, --backup-verified=RESTORE_TESTED dan --backup-file=/absolute/path/backup.sql; script memeriksa data migrasi, audit APPROVED dan kesetaraan wilayah sebelum drop dalam transaksi. Dokumentasi ini tidak menjalankan audit/retirement dan tidak memberikan izin --apply.

Jangan menghidupkan Business/SLSBoundary, sync/IndexedDB lama, fallback geometri atau script migrasi satu kali yang dipensiunkan.

## Playbook insiden

| Gejala | Observasi dan langkah operator |
|---|---|
| Build GIS gagal | Periksa salinan `src/` dan `services/gis/tsconfig.json` di image; jangan menambah file migrasi fiktif |
| Entrypoint timeout | Periksa db health dan koneksi langsung/migration SQL; jangan mengganti dengan db push |
| Readiness wilayah gagal | Periksa ACTIVE dan Area versi sama, registry/manifest slot; impor/release master resmi, tanpa area sintetis |
| 401/403 GIS | Cek jenis endpoint, session/role ADMIN atau ApiClient aktif; jangan membuat fallback auth |
| Submission conflict | Periksa pin versi dan UUID client; jangan retarget versi atau retry konflik non-retryable |
| Pending offline | Periksa owner aktif, network/5xx, snapshot/cache; row user lain dan legacy blocked tetap dipertahankan/ekspor |
| Foto hilang setelah deploy | Cek mounts uploads_data dan path, restore volume sesuai backup |
| HTTP hidup tetapi data gagal | Probe providers hanya auth HTTP; periksa DB, SQL/index, master dan smoke domain |

## Recovery

Admin bootstrap memakai environment dan create-admin setelah akun existing diperiksa; reset password lain belum dipelihara — diisi operator. Regenerate Prisma client mengikuti schema source, bukan schema produksi hasil introspection tak direview. Seed tidak menggantikan pemulihan data/master. [Nginx](../nginx/README.md) hanya opsi SSL jika blok Compose diaktifkan operator.
