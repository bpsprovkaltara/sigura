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

Raw SQL spasial yang baru berada di adapter spatial infrastruktur. Modul `src/modules/spatial` masih menjadi facade kompatibilitas; raw SQL GIS hanya pada repository/service spasial. Jangan menaruh SQL pada page, komponen, controller, atau modul bisnis lain.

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

[eslint.config.mjs](../eslint.config.mjs) membatasi import core, app, presentation target dan Server Action. App tidak mengimpor database konkret atau menjalankan use case secara langsung; use case dirakit melalui composition. Aturan aktual app masih mengizinkan adapter auth infrastruktur.

[allowlist](../eslint.legacy-allowlist.mjs): `LAYER_ALLOWLIST=[]`, `LAYER_MAX=0`; hanya `ThematicMap.tsx` mendapat pengecualian ukuran (`SIZE_MAX=1`). Batas umum file 600 baris, kecuali komponen UI/generated. Allowlist dan nilai maksimum tidak boleh bertambah; pengecualian ukuran tidak membebaskan aturan dependency. Pemeriksaan arsitektur berada di `tests/architecture`.

## Design decisions

- Version pin menjaga jawaban historis dapat dibaca dan divalidasi terhadap schema asal.
- Snapshot Area operasional dipisahkan dari registry batch impor agar audit dan release wilayah tidak tercampur.
- Raw SQL diperlukan untuk Unsupported geometry Prisma, index GIST dan transaksi spasial.
- Proses GIS tetap terpisah saat refactor web berlangsung; jangan mendokumentasikan endpoint eksternal Next yang belum ada.
- Offline outbox per pengguna dan UUID client menjaga replay serta perpindahan session aman.

Belum ada ADR immutable dalam repo. Penambahan keputusan permanen berikutnya mengikuti `docs/decisions/NNNN-kebab-title.md` pada standar workspace.

## Pengecualian

Route V1 tetap ada sebagai tombstone HTTP 410. Folder/source/spec untracked adalah WIP yang harus dijaga. Build GIS saat ini merujuk file migrasi yang hilang; lihat [operations](operations.md#build-dan-image). Pembaruan dokumentasi tidak memperbaiki runtime atau menyatakan target refactor selesai.
