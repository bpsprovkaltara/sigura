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

Next 16.3.3, React 19.2.8, Prisma 5.22.0, TypeScript 5.9.3, Vitest 4.1.8, pnpm 12.6.0 dan NestJS 10. Lockfile root terdiri dari dokumen package manager dan dokumen runtime; [README](../README.md#teknologi) merangkum stack. PostgreSQL/PostGIS menyimpan JSONB dan geometri; Redis dipakai cache/rate limit; Dexie menyimpan outbox di browser.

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

Pemisahan proses Next.js dan NestJS tetap disengaja (session vs API key). Core hexagonal wajib untuk jalur Wilkerstat, Areas, dan SQL spasial. Tiga pola hidup hari ini. Salin pola domain yang sama; jangan membuat module Nest untuk fitur kegiatan Next.

| Domain | Pola hari ini | Entry | Persistence |
|---|---|---|---|
| Areas, baca session | composition | Route statis Next `src/app/api/gis/areas*` | `PrismaAreaRepository` lewat `areas()` |
| Areas, API key | adapter Nest → core | `AreasController` | use case dan repository yang sama |
| Mutasi dan rilis Wilkerstat | adapter Nest → core | Nest lewat `gis-proxy` | `PrismaWilkerstatRepository` |
| Projects | composition (acuan) | Server Action `src/modules/projects` dan halaman `kegiatan` | `PrismaProjectRepository` lewat `projects()` |
| Forms, FormVersion, Assignment | composition | Server Action `src/modules/forms`, halaman builder/assignments/isi/lapangan | `PrismaFormRepository` lewat `forms()` |
| Review dan query submission | composition | Server Action `src/modules/submissions/actions.ts`, halaman data/review/peta, route export | `PrismaSubmissionRepository` lewat `submissions()` |
| Submit dan sync submission | composition | Route `POST /api/submissions` dan `/api/submissions/sync` | `PrismaSubmissionRepository.createWithStatusLog` (satu transaksi; titik lewat adapter spasial) |
| Users, register | composition | Route `POST /api/users/register` | `PrismaUserRepository` lewat `users()`; hash bcrypt diinjeksi |
| Users, CRUD admin | modul datar | Route `/api/users` dan `/api/users/[id]` | `@/lib/prisma` lewat import dinamis |
| Ekspor, search, halaman lapangan | composition | Route ekspor dan `/api/search`, halaman `lapangan/[projectSlug]/[formSlug]` | `projects()`, `submissions()`, `forms().forEnumerator()` |
| Thematic | service Nest | Nest lewat proxy | `this.prisma` di `ThematicService` |

- Composition Next yang hidup: `areas()`, `projects()`, `forms()`, `submissions()`, `users()`, `currentActor()` (session → `Actor`), dan `currentActorOrNull()`. HTTP Wilkerstat hanya di Nest. Jangan dokumentasikan `wilkerstat()` sebagai entry.
- **Acuan migrasi modul (projects):** entity dan port per agregat di `src/core/entities` dan `src/core/repositories`; use case di `src/core/use-cases/<agregat>` menerima `Actor` dan memutuskan otorisasi (aturan bersama di `src/core/services`, misalnya `requireProjectAdmin`); adapter Prisma di `src/infrastructure/database/repositories/<agregat>`; satu entry composition. Server Action tetap memvalidasi Zod di boundary, mengambil actor lewat `currentActor()`, memanggil composition, dan memetakan `AppError` ke bentuk hasil lama. Halaman memanggil composition langsung. Test: use case dengan fake port, action dengan composition di-mock, adapter terhadap DB disposable. Use case baca (daftar, ekspor, statistik) belum menerima `Actor`; otorisasinya masih cek session ADMIN di halaman dan route ekspor sampai dipindah ke core. Use case baru `quickSearch` dan `registerUser` sudah menerima `Actor`.
- **Pengecualian submit:** use case submit/sync mengembalikan union `SubmitResult` (`status`, `code`, `retryable`, `details`), bukan melempar `AppError`. Outbox offline bergantung pada kode dan `retryable` tersebut, dan `ErrorCode` tidak memuatnya. Route hanya meneruskan hasilnya.
- CRUD kegiatan lain di `src/modules` boleh memakai Prisma di action sampai modul itu dimigrasi. Jangan membuat module Nest untuk fitur Next.
- Thematic tetap milik Nest dan tidak seluruhnya hexagonal: `listDatasets` mendelegasikan ke `src/core/use-cases/thematic/list-datasets`, sedangkan import, commit, choropleth, dan Map dry-run tetap di `ThematicService`.
- Browser tidak memegang `GIS_API_KEY`. Proxy menambah Bearer session dan API key hanya di server. `JwtGuard` (ADMIN) dan `ApiKeyGuard` bukan fallback satu sama lain.
- ESLint menolak import statis `@/lib/prisma` di `src/app`, `src/modules`, dan Server Action. `PRISMA_LEGACY_ALLOWLIST` di `eslint.legacy-allowlist.mjs` kosong dan terkunci di 0. Celah tersisa: `src/app/api/users/route.ts` dan `src/app/api/users/[id]/route.ts` masih memakai `await import("@/lib/prisma")`; import dinamis tidak terdeteksi `no-restricted-imports`, jadi keduanya belum lewat composition walau allowlist kosong.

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

Tiga route statis `/api/gis/areas`, `/api/gis/areas/list`, `/api/gis/areas/geojson` memakai composition area langsung. Setelah pencocokan file, rewrite `afterFiles` pada [next.config.ts](../next.config.ts) meneruskan URL GIS lain ke `/api/gis-proxy/[...path]`; proxy menyalurkan Bearer token session dan API key server opsional ke Nest. Service Nest tidak mempunyai global prefix.

Submission publik melalui `POST /api/submissions`; outbox enumerator melalui `POST /api/submissions/sync`. Validasi jawaban selalu menggunakan FormVersion yang dipin. Metadata, geometri dan status ditentukan server. Review/audit dan fitur kegiatan juga menggunakan Server Action; [API](api.md) tidak menganggap setiap aksi sebagai route HTTP terpisah.

## Model keamanan

NextAuth cookie httpOnly untuk web. Read GIS internal menerima actor valid ADMIN/SUPERVISOR/ENUMERATOR; mutasi GIS Nest menggunakan JwtGuard yang mensyaratkan ADMIN. ApiKeyGuard membandingkan SHA-256 `X-API-Key` dengan ApiClient aktif. Keduanya tidak saling fallback. RBAC kegiatan berasal dari ProjectMember, assignment dari user × form × wilayah. [AGENTS](../AGENTS.md#invariant-dan-alur) menyimpan larangan melemahkan invariant.

## Integrasi eksternal

GIS, Redis, PostgreSQL, unggahan dan cache browser merupakan boundary berbeda. Proxy mempertahankan status/content-type/cache-control upstream. Jalur proxy saat ini tidak memiliki pemetaan kegagalan jaringan khusus; jangan menganggap kegagalan upstream menjadi data kosong yang berhasil. Readiness deployment menolak ketiadaan wilayah ACTIVE ber-Area.

## Kontrak lint

[eslint.config.mjs](../eslint.config.mjs) membatasi import core, app, presentation target dan Server Action. App tidak mengimpor `@/infrastructure/**` apa pun (termasuk auth) atau menjalankan use case secara langsung; actor session diambil lewat `currentActor()` di composition; use case dirakit melalui composition. Itu target untuk `src/app` pada jalur composition; `PRISMA_LEGACY_ALLOWLIST` sudah kosong, tetapi `src/app/api/users/route.ts` dan `src/app/api/users/[id]/route.ts` masih memakai `await import("@/lib/prisma")`; import dinamis tidak terdeteksi `no-restricted-imports`, jadi keduanya belum lewat composition walau allowlist kosong.

[allowlist](../eslint.legacy-allowlist.mjs): `LAYER_ALLOWLIST=[]`, `LAYER_MAX=0`; `PRISMA_LEGACY_ALLOWLIST=[]`, `PRISMA_LEGACY_MAX=0`; hanya `ThematicMap.tsx` mendapat pengecualian ukuran (`SIZE_MAX=1`). Batas umum file 600 baris, kecuali komponen UI/generated. Allowlist dan nilai maksimum tidak boleh bertambah; pengecualian ukuran tidak membebaskan aturan dependency. Pemeriksaan arsitektur berada di `tests/architecture`.

## Design decisions

- Version pin menjaga jawaban historis dapat dibaca dan divalidasi terhadap schema asal.
- Snapshot Area operasional dipisahkan dari registry batch impor agar audit dan release wilayah tidak tercampur.
- Raw SQL diperlukan untuk Unsupported geometry Prisma, index GIST dan transaksi spasial.
- Proses GIS tetap terpisah saat refactor web berlangsung; jangan mendokumentasikan endpoint eksternal Next yang belum ada.
- Offline outbox per pengguna dan UUID client menjaga replay serta perpindahan session aman.

Belum ada ADR immutable dalam repo. Penambahan keputusan permanen berikutnya mengikuti `docs/decisions/NNNN-kebab-title.md` pada standar workspace.

## Pengecualian

Route V1 tetap ada sebagai tombstone HTTP 410. Folder/source/spec untracked adalah WIP yang harus dijaga. Build GIS saat ini merujuk file migrasi yang hilang; lihat [operations](operations.md#build-dan-image). Pembaruan dokumentasi tidak memperbaiki runtime atau menyatakan target refactor selesai.
