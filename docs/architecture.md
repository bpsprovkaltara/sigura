# Arsitektur SIGURA

## Prinsip

SIGURA memisahkan proses Next.js dan NestJS GIS, dengan database bersama. Refactor menuju core bebas framework sudah berjalan pada sebagian fitur; struktur target tidak berarti seluruh UI/modul lama sudah dipindahkan.

| Lapisan | Arah dependensi |
|---|---|
| `src/core` | Entity, port repository, use case dan AppError; bebas Next/React/Prisma |
| `src/application/composition` | Merakit use case core dan adapter |
| `src/infrastructure` | Implementasi persistence, auth, parser impor; bergantung core |
| `src/app` dan presentation target | Auth, validasi, rendering dan pemetaan HTTP melalui composition |

## Tech stack

Next 16.3.3, React 19.2.8, Prisma 5.22.0, TypeScript 5.9.3, Vitest 4.1.8, Bun 1.3.14 (package manager dan runtime) dan NestJS 10. Lockfile root `bun.lock`; [README](../README.md#teknologi) merangkum stack. PostgreSQL/PostGIS menyimpan JSONB dan geometri; Redis dipakai cache/rate limit; Dexie menyimpan outbox di browser.

## System context

```mermaid
flowchart LR
  Admin["Admin / reviewer"] --> Web["Next.js: kegiatan, form, review"]
  Petugas["Enumerator PWA / publik online"] --> Web
  Web --> DB["PostgreSQL + PostGIS"]
  Web --> Redis["Redis"]
  Web --> Proxy["Proxy GIS server"]
  Proxy --> GIS["NestJS GIS :4000"]
  Konsumen["Konsumen eksternal: API key"] --> GIS
  GIS --> DB
```

Browser tidak menyimpan key GIS. Enumerator dan reviewer/admin menggunakan session; pengisian publik memiliki boundary anonim dan online tersendiri.

## Struktur dan lapisan

- `src/app`: route/page kelompok admin, lapangan dan publik, HTTP API, login, pengguna, peta.
- `src/core`: kontrak area/Wilkerstat, entity, repository port dan use case.
- `src/application/composition` dan `policies`: perakitan dependency dan policy akses GIS.
- `src/infrastructure/database/repositories/spatial`: adapter SQL PostGIS yang sudah dipindahkan, termasuk Wilkerstat.
- `src/interface-adapters/http`: pemetaan AppError menjadi response.
- `src/shared/contracts/gis`: manifest endpoint area dan parser query; `shared-kernel`/shared menampung kontrak bersama.
- `src/modules`, `src/components`, `src/hooks`, `src/lib`: implementasi fitur/UI yang masih aktif; presentation tetap target, belum folder UI utama.
- `services/gis/src`: module/controller Nest untuk wilayah, thematic, auth dan Prisma; beberapa parser menjadi adapter atas implementasi root.
- `prisma`, `scripts`, `tests/architecture`, `tests/contracts`: data, operasi dan pemeriksaan kontrak.

Raw SQL spasial berada di adapter `src/infrastructure/database/repositories/spatial/`, termasuk deteksi wilayah dan titik Submission serta Attachment. Rilis Wilkerstat dijalankan use case core lewat adapter itu; service Nest hanya meneruskan. SQL non-spasial berparameter boleh berada di adapter repository lain di `src/infrastructure/database/repositories/` bila Prisma Client tidak cukup, misalnya filter dan pencarian JSONB submission. Jangan menaruh SQL pada page, komponen, controller, atau modul bisnis lain.

## Pola per domain

Proses Next.js dan NestJS tetap berjalan selama migrasi GIS bertahap. Route yang sudah dipindah memakai session NextAuth; endpoint Nest yang tersisa tetap memakai JWT atau API key. Core hexagonal wajib untuk jalur Wilkerstat, Areas, dan SQL spasial. Tiga pola hidup hari ini. Salin pola domain yang sama; jangan membuat module Nest untuk fitur kegiatan Next.

**Pindah HTTP GIS.** URL browser ada di `src/lib/gis-client.ts` (`GIS_URL = "/api/gis"`), bukan path Nest. Salin sibling terakhir di `src/app/api/gis/` dan composition yang sudah hidup. Controller Nest hanya untuk status HTTP dan bentuk DTO. Rewrite `fallback` `/api/gis/:path+` ke proxy: rute Next yang baru menang.

| Domain | Pola hari ini | Entry | Persistence |
|---|---|---|---|
| Areas, baca session | composition | Route statis Next `src/app/api/gis/areas*` | `PrismaAreaRepository` lewat `areas()` |
| Areas, API key | adapter Nest → core | `AreasController` | use case dan repository yang sama |
| Lifecycle versi Wilkerstat (daftar, buat, readiness, batal, rilis, rollback) | composition Next | Route Next `GET /api/gis/versions` dan `src/app/api/gis/wilkerstat/versions/**` | `PrismaWilkerstatRepository` lewat `wilkerstat()` dan pool GIS; transaksi rilis memakai advisory lock |
| Import master Wilkerstat (unggah, baris, batch, unduhan sumber) | composition Next | Route Next `src/app/api/gis/wilkerstat/versions/[code]/masters/**` dan `src/app/api/gis/wilkerstat/batches/[batchId]/files/[fileId]` | `PrismaWilkerstatRepository` lewat `wilkerstat()`; parse XLSX di infrastructure; 20MB ditolak sebelum `formData()`; hash file menandai batch yang sudah diterapkan |
| Import polygon Wilkerstat | composition Next | POST/GET `/api/gis/wilkerstat/versions/:code/polygon/:kabCode` dan GET `.../preview` | `PrismaWilkerstatRepository` lewat `wilkerstat()`; multipart ADMIN dibatasi 20 MB per request |
| Projects | composition (acuan) | Server Action `src/modules/projects` dan halaman `kegiatan` | `PrismaProjectRepository` lewat `projects()` |
| Forms, FormVersion, Assignment | composition | Server Action `src/modules/forms`, halaman builder/assignments/isi/lapangan | `PrismaFormRepository` lewat `forms()` |
| Review dan query submission | composition | Server Action `src/modules/submissions/actions.ts`, halaman data/review/peta, route export | `PrismaSubmissionRepository` lewat `submissions()` |
| Submit dan sync submission | composition | Route `POST /api/submissions` dan `/api/submissions/sync` | `PrismaSubmissionRepository.createWithStatusLog` (satu transaksi; titik lewat adapter spasial) |
| Users, CRUD admin dan login kredensial | composition | Route `/api/users`, `/api/users/[id]`, `authorize` NextAuth (`POST /api/users/register` dipensiunkan, 410) | `PrismaUserRepository` lewat `users()`; hash bcrypt diinjeksi |
| Ekspor, search, halaman lapangan | composition | Route ekspor dan `/api/search`, halaman `lapangan/[projectSlug]/[formSlug]` | `projects()`, `submissions()`, `forms().forEnumerator()` |
| Bacaan tematik (daftar dataset, template, rows, choropleth dataset dan master) | composition Next | Route Next `src/app/api/gis/thematic/**` (statis dan `[id]`) | `PrismaThematicRepository` lewat `thematic()` dan pool khusus GIS; XLSX dirender di `src/infrastructure/import/thematic` |
| Mutasi dan dry-run tematik | composition Next | Route Next `POST /api/gis/thematic/import`, `POST .../import/[id]/commit`, `PATCH`/`DELETE .../datasets/[id]` | `PrismaThematicRepository` lewat `thematic()`; parse XLSX di infrastructure; dry-run Map in-memory (TTL 30 menit, per proses) |

- Composition Next yang hidup: `areas()`, `thematic()`, `wilkerstat()`, `projects()`, `forms()`, `submissions()`, `users()`, `currentActor()` (session → `Actor`), `currentActorOrNull()`, dan `requireGisSession()`.
- **Acuan migrasi modul (projects):** entity dan port per agregat di `src/core/entities` dan `src/core/repositories`; use case di `src/core/use-cases/<agregat>` menerima `Actor` dan memutuskan otorisasi (aturan bersama di `src/core/services`, misalnya `requireProjectAdmin`); adapter Prisma di `src/infrastructure/database/repositories/<agregat>`; satu entry composition. Server Action tetap memvalidasi Zod di boundary, mengambil actor lewat `currentActor()`, memanggil composition, dan memetakan `AppError` ke bentuk hasil lama. Halaman memanggil composition langsung. Test: use case dengan fake port, action dengan composition di-mock, adapter terhadap DB disposable. Use case baca submission (daftar, ekspor, pending, statistik) dan users juga menerima `Actor`; halaman tetap memeriksa actor dulu hanya untuk memilih redirect. Route yang perlu menolak sebelum membaca body (CRUD users) memeriksa role lebih dulu, lalu core memeriksa ulang.
- **Pengecualian submit:** use case submit/sync mengembalikan union `SubmitResult` (`status`, `code`, `retryable`, `details`), bukan melempar `AppError`. Outbox offline bergantung pada kode dan `retryable` tersebut, dan `ErrorCode` tidak memuatnya. Route hanya meneruskan hasilnya.
- Tidak ada lagi modul datar: `src/app`, `src/modules`, dan Server Action hanya memakai composition. Jangan membuat module Nest untuk fitur Next.
- Kedua runtime memakai `src/core/use-cases/thematic/list-datasets` dan use case tematik lain di folder yang sama (rows, choropleth, template, dry-run, commit, update, hapus). `MASTER_COLUMNS` di `src/core/entities/thematic.ts` adalah cermin `ThematicService` selama keduanya hidup berdampingan — uji paritas integrasi menjaga isinya sama. Next memakai pool Prisma terpisah dengan maksimal lima koneksi; `DIRECT_DATABASE_URL` diutamakan, dengan `DATABASE_URL` sebagai fallback. Nest `ThematicService` mendelegasikan mutasi ke use case yang sama; state dry-run adalah Map in-memory per proses (bukan Redis). Parser JSON Next untuk field Nest `@IsOptional()` menerima `null` seperti `class-validator`.
- Browser tidak memegang `GIS_API_KEY`. Proxy menambah Bearer session dan API key hanya di server. `JwtGuard` (ADMIN) dan `ApiKeyGuard` bukan fallback satu sama lain.
- ESLint menolak `@/lib/prisma` di `src/app`, `src/modules`, `src/lib`, dan Server Action, baik import statis (`no-restricted-imports`) maupun `import()` dinamis (`no-restricted-syntax`); `import()` `@/infrastructure/**` juga ditolak di `src/app` dan `src/presentation`. Prisma hanya dipakai adapter infrastruktur dan composition; login kredensial NextAuth (`src/lib/auth.ts`) memanggil `users().authenticate`. `src/infrastructure` hanya bergantung ke core: ESLint menolak import `@/application/**`, `@/app/**`, `@/presentation/**`, `@/modules/**`, `@/components/**`, dan `@/lib/auth` dari sana; `requireInternalUser` menerima `authOptions` yang disuntikkan composition.

## Aliran request

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next route / action
  participant C as Composition / use case
  participant D as PostgreSQL/PostGIS
  B->>N: Session + query / envelope submission
  N->>N: Auth, validasi dan scope
  N->>C: Operasi domain dengan actor / versi pin
  C->>D: Adapter parameterized / transaksi
  D-->>C: Data dan hasil geometri
  C-->>N: Hasil atau error domain
  N-->>B: Response HTTP / revalidasi
```

Route Next `/api/gis/areas`, `/api/gis/areas/list`, `/api/gis/areas/geojson`, seluruh `/api/gis/thematic/**`, lifecycle versi Wilkerstat, serta impor/baca master dan polygon (`/api/gis/wilkerstat/versions/[code]/masters/**`, `/api/gis/wilkerstat/batches/[batchId]/files/[fileId]`, dan `/api/gis/wilkerstat/versions/[code]/polygon/**`) dicocokkan lebih dulu; rewrite `fallback` pada [next.config.ts](../next.config.ts) baru meneruskan URL GIS lain ke `/api/gis-proxy/[...path]`. Rewrite tidak boleh dipindah ke `afterFiles`: Next mengevaluasi `afterFiles` sebelum rute dinamis, sehingga `/api/gis/thematic/datasets/[id]/...` tidak akan pernah tercapai. Proxy menyalurkan Bearer token session dan API key server opsional ke Nest. Service Nest tidak mempunyai global prefix.

Submission publik melalui `POST /api/submissions`; outbox enumerator melalui `POST /api/submissions/sync`. Validasi jawaban selalu menggunakan FormVersion yang dipin. Metadata, geometri dan status ditentukan server. Review/audit dan fitur kegiatan juga menggunakan Server Action; [API](api.md) tidak menganggap setiap aksi sebagai route HTTP terpisah.

## Model keamanan

NextAuth cookie httpOnly untuk web. Read GIS internal menerima actor valid ADMIN/SUPERVISOR/ENUMERATOR. Bacaan tematik memakai `requireGisSession()` (401 tanpa session valid atau secret terkonfigurasi); route baca area tetap memakai `currentActor()`. Mutasi tematik serta impor/baca master dan polygon Wilkerstat di Next memakai `requireGisAdmin()` (403 untuk non-admin) sebelum membaca unggahan atau JSON. Endpoint admin yang dipanggil langsung di Nest memakai JwtGuard yang mensyaratkan ADMIN. ApiKeyGuard membandingkan SHA-256 `X-API-Key` dengan ApiClient aktif. Keduanya tidak saling fallback. RBAC kegiatan berasal dari ProjectMember, assignment dari user × form × wilayah. [AGENTS](../AGENTS.md#invariant-dan-alur) menyimpan larangan melemahkan invariant.

## Integrasi eksternal

GIS, Redis, PostgreSQL, unggahan dan cache browser merupakan boundary berbeda. Proxy mempertahankan status/content-type/cache-control upstream. Jalur proxy saat ini tidak memiliki pemetaan kegagalan jaringan khusus; jangan menganggap kegagalan upstream menjadi data kosong yang berhasil. Readiness deployment menolak ketiadaan wilayah ACTIVE ber-Area.

## Kontrak lint

[eslint.config.mjs](../eslint.config.mjs) membatasi import core, app, presentation target dan Server Action. App tidak mengimpor `@/infrastructure/**` apa pun (termasuk auth) atau menjalankan use case secara langsung; actor session diambil lewat `currentActor()` di composition; use case dirakit melalui composition. Aturan yang sama berlaku untuk `import()` dinamis.

[allowlist](../eslint.legacy-allowlist.mjs): semua daftar kosong dan setiap `*_MAX` terkunci di 0, sehingga tidak ada pengecualian legacy. Batas umum file 600 baris, kecuali komponen UI/generated. Menambah pengecualian membuat lint dan test arsitektur gagal. Pemeriksaan arsitektur berada di `tests/architecture`.

## Design decisions

- Version pin menjaga jawaban historis dapat dibaca dan divalidasi terhadap schema asal.
- Snapshot Area operasional dipisahkan dari registry batch impor agar audit dan release wilayah tidak tercampur.
- Raw SQL diperlukan untuk Unsupported geometry Prisma, index GIST dan transaksi spasial.
- Proses GIS tetap terpisah saat refactor web berlangsung; jangan mendokumentasikan endpoint eksternal Next yang belum ada.
- Offline outbox per pengguna dan UUID client menjaga replay serta perpindahan session aman.

Belum ada ADR immutable dalam repo. Penambahan keputusan permanen berikutnya mengikuti `docs/decisions/NNNN-kebab-title.md` pada standar workspace.

## Pengecualian

Route V1 tetap ada sebagai tombstone HTTP 410. Folder/source/spec untracked adalah WIP yang harus dijaga. Build GIS saat ini merujuk file migrasi yang hilang; lihat [operations](operations.md#build-dan-image). Pembaruan dokumentasi tidak memperbaiki runtime atau menyatakan target refactor selesai.
