# SIGURA — Platform Pengumpulan Data Spasial

SIGURA adalah platform pengumpulan data spasial generik. Admin membuat kegiatan
dan kuesioner berversi; enumerator mengumpulkan data secara offline berdasarkan
assignment wilayah; responden publik dapat mengisi secara online; reviewer
memeriksa submission sebelum data dipakai pada dashboard, ekspor, dan peta
tematik.

## Fitur

- **Form dinamis berbasis JSON Schema** dengan `FormVersion` immutable dan
  conditional logic. Publish menghasilkan versi baru, bukan mengubah versi lama.
- **Submission JSONB bergeometri PostGIS**, attachment ber-geotag, dan audit
  lewat `StatusLog`.
- **PWA lapangan** dengan outbox Dexie, assignment enumerator, dan validasi
  wilayah. Snapshot form dan cache area bertahan pada cold relaunch offline.
- **Master wilayah versioned** (`WilkerstatVersion` / `Area`) plus service GIS
  terpisah untuk integrasi eksternal.
- **Dashboard kegiatan, review queue, ekspor CSV/GeoJSON**, dan peta submission
  maupun tematik.

## Teknologi

| Area | Implementasi |
|---|---|
| Runtime & paket | Bun |
| Web | Next.js 16, React 19 |
| Service GIS | NestJS 10 di `services/gis/` (workspace) |
| Persistence | PostgreSQL + PostGIS, Prisma 5 |
| Auth | NextAuth 4 (session httpOnly), bcrypt |
| Form | JSON Schema + rjsf 6, AJV 8, React Hook Form, Zod |
| UI | shadcn/Radix, Tailwind 4, MapLibre GL 5, sonner |
| State | TanStack Query 5, Zustand |
| Offline | Dexie 4 (`SiguraOutboxDB`), `next-pwa` |
| Lain | ioredis |

### Arsitektur

```text
Browser
  ├─ Next.js 16
  │    ├─ NextAuth/session
  │    ├─ Project, Form, Submission
  │    └─ /api/gis/[...path] ── proxy server-side ──┐
  └─ tidak pernah menerima GIS_API_KEY              │
                                                    ▼
                                          NestJS GIS service
                                         JWT admin | API key eksternal
                                                    │
                                                    ▼
                                      PostgreSQL + PostGIS + Prisma
```

Model domain:

```text
Project → Form → FormVersion (immutable) → Submission → Attachment
                                               │
                                               └──→ StatusLog

WilkerstatVersion → Area → Assignment
```

`ProjectMember` adalah RBAC per kegiatan; `Assignment` mengikat user × form ×
area. Raw query spasial hanya boleh berada di `src/modules/spatial/` (web) dan
repository/service spasial di GIS — tidak di page, component, atau controller.
`services/gis/` adalah satu-satunya service tambahan dan berbagi database yang
sama.

Keputusan lengkap dan roadmap ada di
[plans/ARSITEKTUR_SIGURA_V2.md](plans/ARSITEKTUR_SIGURA_V2.md).

## Prasyarat

- Bun.
- PostgreSQL dengan ekstensi PostGIS.
- Redis (untuk `REDIS_URL`).
- Berkas environment lokal — lihat bagian berikutnya.

## Mulai cepat

```bash
# 1. Pasang dependency
bun install --frozen-lockfile

# 2. Siapkan database development
bun run db:push          # hanya untuk DB development yang sengaja dipilih
bun run setup:postgis

# 3. Buat akun admin pertama
bun run create:admin

# 4. Jalankan
bun run dev              # web saja
bun run dev:gis          # service GIS saja
bun run dev:all          # keduanya, output berlabel
```

HTTPS lokal tersedia lewat `bun run dev:https` (butuh sertifikat di `certs/`);
langkahnya di [docs/setup/HTTPS_SETUP.md](docs/setup/HTTPS_SETUP.md).

> `db:push` **tidak** dipakai di produksi. Produksi memakai migrasi aditif yang
> direview; jangan mengaktifkan schema sync destruktif pada entrypoint.

## Variabel lingkungan

Salin nilai ke secret manager atau environment deployment. Jangan commit nilai
asli — [`.env.production.example`](.env.production.example) hanya berisi
placeholder.

| Nama | Keterangan |
|---|---|
| `DATABASE_URL` | Koneksi PostgreSQL/PostGIS, dipakai web dan GIS |
| `POSTGRES_PASSWORD` | Password database untuk deployment container |
| `REDIS_URL` | Koneksi Redis |
| `NEXTAUTH_URL` | Base URL publik aplikasi |
| `NEXTAUTH_SECRET` | Keluaran `openssl rand -base64 32` |
| `GIS_API_KEY` | Kunci konsumen eksternal GIS. **Hanya dibaca di server** — tidak pernah sampai ke JavaScript klien |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | Akun admin awal untuk `create:admin` |
| `DEMO_MODE` | Mode demo |
| `NODE_ENV` | `production` saat deployment |

## Perintah

### Web

| Perintah | Kegunaan |
|---|---|
| `bun run dev` / `dev:gis` / `dev:all` | Dev server |
| `bun run build` | `prisma generate` + build Next |
| `bun run start` | Jalankan hasil build |
| `bun run lint` | ESLint |
| `bun run db:push` / `db:seed` / `db:studio` | Prisma untuk development |
| `bun run setup:postgis` | Pasang ekstensi dan objek PostGIS |
| `bun run create:admin` | Buat akun admin |
| `bun run seed:bps-users` | Seed pengguna BPS |
| `bun run test:db` / `test:detect` | Skrip diagnostik |
| `bun run retire:v1` | Audit retirement V1 (read-only) |

### Service GIS

| Perintah | Kegunaan |
|---|---|
| `bun run --cwd services/gis typecheck` | `tsc --noEmit` |
| `bun run --cwd services/gis test` | Unit + setup DB integrasi |
| `bun run --cwd services/gis test:integration` | Integration test registry Wilkerstat |
| `bun run --cwd services/gis test:e2e` | E2E controller Wilkerstat |
| `bun run --cwd services/gis test:coverage` | Coverage scope GIS |

### Docker

`Makefile` membungkus `docker-compose.yml`. Jalankan `make help` untuk daftar
lengkap; target yang tersedia mencakup `build`, `up`, `down`, `restart`, `logs`,
`shell`, `db-shell`, `db-migrate`, `db-studio`, `backup-db`, `restore-db`,
`create-admin`, dan `status`.

## Struktur direktori

```text
src/
├── app/
│   ├── (admin)/          # Dashboard, kelola kegiatan dan form
│   ├── (field)/          # PWA enumerator
│   ├── (public)/         # Pengisian publik
│   ├── api/              # Route handler, termasuk proxy /api/gis/[...path]
│   ├── map/              # Peta submission dan tematik
│   └── ...               # login, profile, users, offline
├── modules/
│   ├── forms/            # JSON Schema, FormVersion, builder
│   ├── submissions/      # Validasi, status, review
│   ├── projects/         # Kegiatan, anggota, assignment
│   ├── attachments/      # Unggahan ber-geotag
│   ├── spatial/          # SATU-SATUNYA tempat raw query PostGIS di web
│   └── thematic/         # Agregasi peta tematik
├── components/           # ui/, layout/, providers/, thematic-map/, users/
├── hooks/  lib/  types/
services/gis/             # NestJS: Wilkerstat, Area, polygon, data tematik
prisma/                   # schema.prisma + migrations
scripts/                  # setup-postgis, create-admin, retire-v1, dll.
tests/  docs/  plans/  nginx/  certs/
```

## Pengujian

```bash
bun test src tests
bun test src tests --coverage
bun run lint
bunx tsc --noEmit
bun run build
```

Test GIS dijalankan terpisah (lihat tabel perintah) dan membuat database
integrasi — pastikan URL menunjuk database disposable, bukan development bersama
apalagi produksi.

Verifikasi minimum per area perubahan:

| Area | Verifikasi |
|---|---|
| Utility/component/server logic web | Test terfokus, suite web, lint, typecheck |
| Form dan submission | Schema valid/invalid, pin versi, mode, auth, area, attachment, status |
| Dexie/outbox | Isolasi per user, blocked legacy row, retry 4xx/5xx/network, replay idempoten, cold relaunch |
| Prisma/PostGIS | Generate client, migrasi di DB disposable, constraint/index, query spasial |
| Parser/service/controller GIS | Typecheck + unit test terfokus |
| Registry/release Wilkerstat | Integration test readiness, transaksi, lock, batch current/superseded |
| HTTP GIS | E2E 401/403/sukses untuk JWT admin dan API key aktif/nonaktif, limit upload |
| UI browser kritis | Smoke: login, publish, pengisian, offline→online, review, ekspor, peta |

Target coverage untuk kode baru atau berubah ≥80% (lines/functions/statements).
`services/gis/bunfig.toml` punya threshold untuk scope GIS; sisi web **belum**
punya gate coverage global — jangan mengklaim seluruh repo bergate 80%. Belum ada
harness Playwright/E2E web, jadi alur browser kritis diverifikasi lewat smoke
test eksplisit.

## Deployment dan master wilayah

Workflow `.github/workflows/deploy.yml` membangun container dan memverifikasi
sedikitnya satu `WilkerstatVersion` berstatus `ACTIVE` punya data `Area`.
Verifikasi ini fail-closed. Deployment **tidak** mengimpor boundary lama secara
otomatis dan tidak membuat area sintetis — master wilayah harus dimuat lebih dulu
lewat workflow impor GIS yang disetujui.

Snapshot `Area` operasional berbeda dari registry dan batch impor. Batch historis
immutable; reimport membuat batch baru dan menandai batch lama superseded.

Setup CI/CD ada di [docs/CI_CD_SETUP.md](docs/CI_CD_SETUP.md).

### Retirement objek V1

Audit selalu read-only dan aman dijalankan:

```bash
bun scripts/retire-v1.ts
```

Mode `--apply` **tidak boleh** menjadi bagian deployment atau CI. Cutover
memerlukan maintenance window, persetujuan operator, backup yang sudah diuji
dapat dipulihkan, dan parameter konfirmasi yang dijelaskan di
[docs/deployment/V1_RETIREMENT.md](docs/deployment/V1_RETIREMENT.md).

## Keamanan

- Validasi setiap boundary dengan Zod, class-validator, JSON Schema/AJV, dan
  parser berlimit sesuai jenis input.
- `JwtGuard` memverifikasi token session NextAuth untuk operasi internal/admin
  GIS dan menegakkan role `ADMIN`. `ApiKeyGuard` menangani konsumen eksternal
  lewat hash SHA-256 header `X-API-Key`. Keduanya **bukan** fallback satu sama
  lain; secret kosong harus menghasilkan penolakan aman.
- Authentication selalu diikuti authorization per project/form/assignment.
- Raw SQL parameterized adalah default. Varian `Unsafe` terbatas pada DDL/tooling
  dengan input terkontrol dan perlu review khusus.
- Route publik, enumerator, admin, dan konsumen GIS eksternal adalah trust
  boundary berbeda. Endpoint publik perlu rate limit; detail error hanya di log
  server.
- Batasi ukuran body, upload, entry archive, koordinat, dan kompleksitas geometri
  sebelum parsing atau persistence.
- Jangan hardcode atau mencatat token, cookie, password, maupun API key. Gunakan
  environment variable atau secret manager.
- Tinjau `git diff` dan jalankan dependency audit sebelum push.

## Dokumentasi

- [`CLAUDE.md`](CLAUDE.md) / [`AGENTS.md`](AGENTS.md) — sumber kebenaran,
  invariant, matriks test, Definition of Done.
- [`docs/`](docs/) — [README](docs/README.md),
  [CI/CD](docs/CI_CD_SETUP.md),
  [HTTPS](docs/setup/HTTPS_SETUP.md),
  [ikon PWA](docs/setup/PWA_ICONS_GUIDE.md),
  [retirement V1](docs/deployment/V1_RETIREMENT.md).
- [`plans/ARSITEKTUR_SIGURA_V2.md`](plans/ARSITEKTUR_SIGURA_V2.md) — desain dan
  roadmap.
- [`DESIGN.md`](DESIGN.md), [`PRODUCT.md`](PRODUCT.md).
- `graphify-out/GRAPH_REPORT.md` — knowledge graph kode.

## Kontribusi

- Rencanakan perubahan kompleks lebih dulu. Untuk bug dan fitur: tulis test gagal,
  implementasikan seminimal mungkin, lalu refactor.
- Jaga invariant versioning, spasial, offline, dan security tetap utuh. Ringkasnya:
  `FormVersion` terpublikasi tidak pernah diedit, `Submission.formVersionId` tidak
  pernah diretarget, dan metadata otoritatif ditentukan server — bukan diambil
  dari `Submission.data`.
- Perubahan data memakai migrasi aditif dan divalidasi di database disposable.
- Jalankan lint, typecheck, test, dan build yang relevan; laporkan angka coverage
  yang sebenarnya.
- Perbarui dokumentasi atau runbook yang terdampak.

## Lisensi

Privat — penggunaan internal BPS Provinsi Kalimantan Utara. Tidak ada lisensi
publik yang diberikan.
