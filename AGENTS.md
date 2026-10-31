# Panduan Agent — SIGURA

Platform pengumpulan data spasial V2. Berlaku untuk agent mana pun di seluruh repo.
Mulai dari working copy aktif, termasuk perubahan yang belum di-commit.
Jangan revert, menghapus, atau merapikan perubahan di luar tugas.

## Identitas proyek

Platform internal BPS Kalimantan Utara untuk kegiatan, form immutable, pengumpulan
lapangan offline, pengisian publik online, review dan data spasial. Aplikasi
yang dipakai pengguna adalah Next.js di `src/`. Service GIS di `services/gis/`
tetap proses NestJS terpisah. Keduanya berbagi PostgreSQL/PostGIS dengan trust
boundary masing-masing.

## Stack

| Teknologi | Kontrak terverifikasi |
|---|---|
| Node dan paket | `>=20.19.0 <21`, pnpm 12.6.0 |
| Web | Next 16.3.3, React/React DOM 19.2.8 |
| GIS | NestJS 10 |
| Persistence | Prisma/client 5.22.0, PostgreSQL/PostGIS |
| Bahasa/test | TypeScript 5.9.3, Vitest 4.1.8 |
| UI/offline | Tailwind 4.3.3, shadcn/Radix, MapLibre, Figtree, Dexie 4 |
| Auth/form/state | NextAuth 4, rjsf 6/AJV 8, Zod, TanStack Query 5 |

Aplikasi di `src/` adalah Next.js. NestJS 10 hanya proses GIS. Jangan
menerapkan module, controller, guard, pipe, atau `class-validator` Nest pada
route handler, Server Action, atau komponen Next.

Versi resolved dari kedua dokumen YAML pnpm-lock; runtime Node dari manifest
dan .node-version. Jangan menyimpulkan dependency dari header lockfile saja.

## Perintah

```bash
pnpm install --frozen-lockfile
pnpm dev             # web
pnpm dev:gis         # service GIS
pnpm dev:all
pnpm exec prisma generate
pnpm setup:postgis
```

`pnpm db:push` hanya untuk database development yang sengaja dipilih.
Produksi memakai migrasi aditif terkontrol — jangan menjalankan schema sync
destruktif di entrypoint.

Audit retirement V1 aman dibaca: `pnpm exec tsx scripts/retire-v1.ts` (tanpa flag =
read-only). Mode `--apply` **destruktif** dan hanya untuk operator berwenang
dalam maintenance window setelah backup tervalidasi dan restore test berhasil.
Jangan dijalankan dari agent maupun CI.

Scripts lengkap/verbatim ada di [development](docs/development.md#scripts).
Script GIS test/coverage/integration/e2e memakai `pnpm --workspace-root`, bukan
runner Bun atau unit scope GIS terisolasi. Produksi SQL runtime memakai
`prisma db execute` melalui koneksi langsung.

## Sumber kebenaran

Urutan saat fakta berbeda: (1) kontrak runtime `package.json`,
`services/gis/package.json`, `pnpm-lock.yaml`, konfigurasi TypeScript; (2) kontrak data
`prisma/schema.prisma` + `prisma/migrations/`; (3) implementasi dan test aktif di
`src/`, `services/gis/src/`, `scripts/`; (4) kontrak operasional
`docker-compose.yml`, `Dockerfile`, entrypoint, `.github/workflows/`;
(5) peta dokumentasi di `README.md`.

**Working copy aktif mengalahkan asumsi dari riwayat Git.** Dokumen desain
menjelaskan niat; package script, schema, migrasi, test, dan kode aktif
menentukan perilaku nyata.

## Struktur / Lapisan

Node.js + pnpm adalah runtime dan package manager (`pnpm-lock.yaml` dan field
`packageManager`). Next.js 16.3.3 + React 19.2.8 di `src/` menangani UI, session, form,
submission, review, ekspor, dan PWA. NestJS 10 hanya hidup di `services/gis/`
untuk API Wilkerstat, polygon, data tematik, dan endpoint GIS yang tidak
dilayani route Next. Persistence bersama PostgreSQL +
PostGIS + Prisma 5. Form engine JSON Schema lewat rjsf; komponen shadcn/Radix.
Peta MapLibre; operasi geometri persisten dikerjakan PostGIS. Offline enumerator
memakai Dexie (outbox V2 + snapshot form/wilayah).

Next dan GIS berbagi database tapi punya boundary proses dan autentikasi
masing-masing.

```text
Browser
  ├─ Next.js 16.3.3: UI, session, form, submission, review, export
  │    └─ /api/gis → gis-proxy ── proxy server-side ──┐
  └─ tidak pernah memegang GIS_API_KEY              │
                                                    ▼
                                          NestJS GIS service
                                    JWT admin | API key eksternal
                                                    │
                                                    ▼
                                      PostgreSQL + PostGIS + Prisma
```

Tiga route statis `/api/gis/areas`, `/api/gis/areas/list`, dan `/api/gis/areas/geojson` memakai composition langsung. URL GIS lain memakai rewrite afterFiles ke
`src/app/api/gis-proxy/[...path]/route.ts`, jalan browser menuju service GIS.
Proxy mengambil session token httpOnly, meneruskannya sebagai Bearer JWT/JWE,
dan menambahkan `GIS_API_KEY` **hanya di server** bila dikonfigurasi. Jangan
menghubungkan browser langsung ke service GIS dan jangan membocorkan API key ke
bundle klien.


Struktur aktual juga memuat `src/core/`, `src/application/composition/`,
`src/infrastructure/`, `src/interface-adapters/` dan kontrak `src/shared/`.
UI utama masih di `src/components/` dan `src/modules/`; `presentation/` adalah
target refactor. Raw SQL spasial berada di adapter
`src/infrastructure/database/repositories/spatial/`. Nest GIS tetap proses terpisah.

## Invariant dan alur

Rantai inti yang tidak boleh diputus:

```text
Project → Form → FormVersion (immutable) → Submission
```

1. Admin membuat `Project`, anggota, `Form`, geoConfig, mode, dan assignment.
2. Publish menghasilkan `FormVersion` immutable berisi schema/uiSchema/builderConfig.
3. Enumerator memakai assignment dan snapshot `FormVersion` yang dipin;
   submission publik berjalan online lewat endpoint publik.
4. Server memvalidasi envelope dan jawaban terhadap **versi yang dipin, bukan
   versi terbaru**, berikut hak akses, mode, lokasi, dan wilayah.
5. Server menetapkan metadata sendiri, mendeteksi Area, membentuk geometri, lalu
   menyimpan `Submission` (dengan `formVersionId`, data, geometri, status, mode,
   versi Wilkerstat). `Attachment` dan `StatusLog` tetap terpisah.
6. Review mengubah status lewat alur auditable; dashboard, ekspor, dan peta
   selalu membaca submission bersama schema versi asalnya.

`ProjectMember` mengatur RBAC per kegiatan. `Assignment` mengikat
enumerator × form × area. **Jangan** menggantinya dengan role global, slug dari
klien, atau lookup form "terbaru".

- `FormVersion` yang sudah dipublikasikan **tidak boleh diedit atau dihapus**.
  Perubahan form berarti publish versi baru.
- `Submission.formVersionId` selalu dipin dan **tidak boleh diretarget**.
- Wilkerstat selalu versioned lewat `WilkerstatVersion`. Query `Area`, cascade
  jawaban, geometri, dan metadata submission harus memakai versi yang tepat —
  jangan mencampur kode atau hierarchy lintas semester.
- Snapshot `Area` operasional berbeda dari registry/batch impor. Batch historis
  immutable; reimport membuat batch baru dan menandai batch lama **superseded**,
  bukan mengubah batch lama diam-diam.
- **Raw query spasial hanya boleh berada di** `src/infrastructure/database/repositories/spatial/`
  untuk adapter web, dan repository/service spasial Wilkerstat/Area di GIS. Jangan
  menaruh SQL PostGIS di page, component, route handler, Server Action, atau modul bisnis lain.
  Controller Nest hanya ada di `services/gis/`.
- Raw SQL parameterized adalah default. Varian `Unsafe` terbatas pada DDL/tooling
  dengan input terkontrol dan wajib review khusus.
- Metadata otoritatif **tidak boleh diambil dari `Submission.data`** — server
  menetapkan sendiri project, user, status, versi, dan geometri.
- PostGIS, constraint unik, dan index GIST adalah bagian kontrak runtime, bukan
  optimasi opsional.
- Route publik, enumerator, admin, dan konsumen GIS eksternal adalah **trust
  boundary berbeda** — jangan menyamakan kebijakan auth atau rate limit-nya.

### Readiness dan larangan V1

Sebuah release belum siap dideploy bila tidak ada sedikitnya satu
`WilkerstatVersion` berstatus `ACTIVE` yang punya baris `Area`. Gate ini hidup
di workflow deployment dan **harus tetap fail-closed**. Master Wilkerstat
diimpor lewat workflow GIS yang disetujui — jangan menyisipkannya sebagai
fallback deployment dan jangan membuat area sintetis.

Jangan menghidupkan kembali V1 dalam bentuk apa pun: model/tabel `Business` atau
`SLSBoundary`, pipeline sync lama, IndexedDB lama, route/page/component lama,
fallback spasial V1, atau script migrasi satu kali yang sudah dipensiunkan.

### Offline outbox dan idempotensi

`SiguraOutboxDB` adalah outbox V2 secara produk; nomor schema internal Dexie
boleh terus naik.

- Setiap row baru wajib punya `ownerUserId`, `formVersionId`, dan UUID
  `clientSubmissionId`.
- Sinkronisasi **hanya** memproses row milik user aktif. Row user lain
  dilewati — bukan dipindah, bukan dihapus.
- Idempotency key server adalah pasangan `(submittedById, clientSubmissionId)`.
- Replay identik mengembalikan submission yang sama. ID yang sama dipakai untuk
  `FormVersion` berbeda menghasilkan **conflict non-retryable**.
- Network error dan 5xx tetap pending; 4xx diklasifikasikan eksplisit. Data
  legacy tanpa identitas lengkap **diblokir dan dapat diekspor** — bukan ditebak
  atau di-upgrade diam-diam.
- Snapshot form immutable dan cache area harus membuat cold relaunch offline
  tetap memakai versi yang dipin.

## Keamanan

- Aplikasi Next memvalidasi input di system boundary dengan Zod, JSON
  Schema/AJV, atau parser terikat ukuran. Route dan Server Action memakai
  session NextAuth (`getServerSession`) plus otorisasi per project, form, dan
  assignment. Jangan memakai module, controller, guard, pipe, atau
  `class-validator` Nest di `src/`.
- Service GIS memvalidasi dengan `class-validator` dan `ValidationPipe`.
  Mutasi admin memakai `JwtGuard`: token NextAuth diverifikasi dan operasi
  admin harus ber-role `ADMIN`. Konsumen eksternal memakai `ApiKeyGuard`:
  baca `X-API-Key`, hash SHA-256, cocokkan `ApiClient.keyHash`, tolak key
  tidak dikenal atau nonaktif.
- Di service GIS, **JWT dan API key bukan fallback satu sama lain.**
- Secret kosong harus menyebabkan penolakan aman — jangan pernah membuat
  fallback "allow". Berlaku untuk Next maupun service GIS.
- Jangan hardcode atau mencatat token, cookie, password, API key, atau data
  sensitif. Secret hanya dari environment, tanpa default produksi.
- Authentication saja tidak cukup: terapkan authorization per
  project/form/assignment.
- Endpoint publik wajib rate-limited dengan error aman; detail diagnostik hanya
  di log server.
- Batasi body, upload, nama file/archive entry, koordinat, jumlah titik
  geometri, dan tipe konten sebelum parsing maupun persistence.

## Cara kerja

Alur minimum: pahami konteks, lakukan perubahan terarah, verifikasi sesuai
dampak, reviu, lalu laporkan hasil dan batasnya. Tool atau skill yang kebetulan
terpasang boleh membantu mencapai hasil itu. Kolega menyelesaikan pekerjaan
yang sama lewat perintah dan proses di repo ini.

- Pahami konteks dari kode, test, package script, dan diff sebelum mengubah.
  Cari dulu; jangan membaca file besar utuh bila pencarian sudah cukup. Jika
  indeks `.codegraph/` ada di root, pakai untuk mencari simbol. Jika tidak ada,
  pakai pencarian teks di repo.
- **Untuk perilaku version-sensitive** Next.js 16.3.3, React 19.2.8, Prisma 5,
  Dexie, atau library lain di aplikasi web: rujuk dokumentasi resmi versi aktif.
  NestJS 10 hanya bila perubahan menyentuh `services/gis/`. Catat versi yang
  diverifikasi dan jangan menerapkan contoh dari major version lain.
- Untuk fitur atau bug: mulai dari test yang gagal, implementasi minimal, lalu
  refactor. **Jangan mengubah test hanya untuk menyembunyikan defect.**
- Jaga fungsi kecil, error eksplisit, data immutable. Jangan memutasi
  object/array yang diterima dari caller.
- Kerjakan hanya file yang termasuk tugas. Jangan menimpa working tree orang lain.
- Ikuti struktur heading yang sudah ada di tiap dokumen. `PRODUCT.md` dan
  `DESIGN.md` berada di root; dokumen durabel lain di `docs/`. Artefak sesi
  tidak di-commit.
- Networked tools read-only secara default; memodifikasi resource eksternal
  butuh persetujuan eksplisit.
- Perubahan kode web wajib menjalankan tes yang relevan serta `pnpm lint` dan
  `pnpm type-check` bila menyentuh tipe atau lint. Matriks lengkap ada di
  [Verifikasi](#verifikasi). Laporkan perintah yang tidak dijalankan dan
  alasannya.

### Workflow lintas-agent

Jika `../../WORKFLOW.md` ada, repo ini berada di workspace pemilik: baca dan ikuti aturan workspace yang relevan sebagai tambahan. Jika tidak ada, instruksi dalam repo ini sudah cukup; ketiadaan dokumen atau tool workspace bukan penghalang untuk mengembangkan proyek.

Invariant, keamanan, dan verifikasi di file ini tetap berlaku di kedua
lingkungan. Jika aturan tambahan bertentangan dengan aturan repo, jelaskan
konfliknya. Jangan melemahkan invariant, keamanan, atau verifikasi.

Reviu independen sebelum serah terima. Jika sesi berjalan di herdr, reviu
lewat annotator dan tangani `request_changes` atau `reject` sebelum
melanjutkan.

## Verifikasi

Web, dari root repositori:

```bash
pnpm test
pnpm test:coverage
pnpm lint
pnpm type-check
pnpm build
```

GIS typecheck terpisah; script test paket GIS meneruskan ke runner root:

```bash
pnpm --filter sigura-gis type-check
pnpm --filter sigura-gis test
pnpm test:integration
pnpm test:e2e
pnpm --filter sigura-gis test:coverage
```

Test GIS menyiapkan database integrasi terpisah dan memerlukan
PostgreSQL/PostGIS. Pastikan URL menunjuk **database disposable** — bukan
development bersama, bukan production.

| Perubahan | Verifikasi minimum |
|---|---|
| Utility/component/server logic web | test terfokus → `pnpm test`; lint dan typecheck |
| Form/schema/submission | unit schema + alur publish/version pin + auth/mode/area + replay idempoten |
| Offline/Dexie | policy per-user, row blocked, retry 4xx/5xx/network, smoke cold relaunch |
| Prisma/migrasi/PostGIS | review SQL, generate client, test pada DB disposable, cek index/constraint dan rollback operasional |
| Controller, parser, atau service di `services/gis/` | typecheck + unit test terfokus |
| Registry/release Wilkerstat | `test:integration` termasuk readiness, transaksi, lock, batch superseded |
| Boundary HTTP GIS | `test:e2e` termasuk 401/403, JWT admin, API key aktif/nonaktif, limit upload |
| Role/akses halaman | `test:e2e:web` (smoke matriks peran Playwright) |
| UI browser kritis | smoke login, publish, pengisian, offline→online, review, ekspor, peta terdampak |

`test:e2e:web` (Playwright, `e2e/`) baru mencakup smoke matriks peran: login,
halaman utama per peran, dan penolakan halaman peran lain. Alur browser kritis
lain tetap butuh smoke eksplisit atau harness dalam scope task — **jangan
mengklaim E2E web lulus bila tidak dijalankan**. Rincian di
[testing](docs/testing.md#e2e-web).

### Pagar dependency refactor

Target dependency adalah `app/presentation → application/composition → core`
dan `infrastructure → core`. `core/` bebas Next, React, Prisma, dan database;
`app/` maupun `presentation/` tidak mengimpor infrastruktur konkret, termasuk
lewat `import()`. Aturan ESLint dijelaskan di `docs/architecture.md`; allowlist
pengecualian kosong dan terkunci di 0 — jangan menambah pengecualian.

Target coverage >=80% untuk kode baru/berubah pada lines/functions/statements
yang relevan. Saat ini Vitest tidak memiliki gate coverage global aktif untuk
web maupun GIS; `services/gis/bunfig.toml` tidak dipakai oleh runner pnpm/Vitest.
Jangan mengklaim 80% seluruh repo atau gate CI yang tidak ada.


Test integrasi wajib `TEST_DATABASE_URL` lokal tanpa query parameter/fragment
dan `TEST_DATABASE_DISPOSABLE=1`. URL tanpa nama database: helper menurunkan
dan membuat `sigura_<slug>_test` serta `_migration_test` dari slug worktree.
DATABASE_URL aplikasi tidak menjadi fallback. Akun uji dan seed ada di
[testing](docs/testing.md). Untuk perubahan dokumentasi saja, periksa tautan relatif,
heading yang sudah ada di file, kecocokan perintah dengan manifest, dan
`git diff --check`. Full test atau build aplikasi tidak wajib.

## Definition of Done

Requirement terpenuhi tanpa melanggar invariant domain, versioning, offline, atau
security · test relevan ditambah/diperbarui dan benar-benar lulus ·
lint/typecheck/build/integration/E2E yang relevan sudah dijalankan atau
keterbatasannya dilaporkan jelas · coverage kode baru/berubah >=80% diukur jujur ·
migrasi bersifat aditif, tervalidasi pada database disposable, dan tidak
menghidupkan V1 · tidak ada secret, data sensitif, SQL injection, bypass auth,
atau detail error bocor · dokumentasi/runbook terdampak selaras dengan runtime ·
`git diff --check` bersih dan diff akhir sudah dibaca.

Jangan menjalankan `git reset --hard`, `git clean`, checkout destruktif,
`rm -rf`, drop database/table, retirement `--apply`, atau menimpa perubahan orang
lain. Jangan commit, push, merge, publish, release, mengubah credential, atau
memodifikasi resource eksternal tanpa permintaan dan persetujuan eksplisit.

## Rujukan

[README](README.md#dokumentasi) memetakan seluruh dokumen durabel.
[PRODUCT](PRODUCT.md), [DESIGN](DESIGN.md), [arsitektur](docs/architecture.md),
[API](docs/api.md), [database](docs/database.md), [operations](docs/operations.md),
[development](docs/development.md), [HTTPS](docs/setup/https-setup.md),
[ikon PWA](docs/setup/pwa-icons-guide.md), [GIS](services/gis/README.md) dan
[Nginx opsional](nginx/README.md). [Testing](docs/testing.md) memuat DB uji per
worktree, akun uji, dan E2E web; [`docs/agents/`](docs/agents/) berisi konfigurasi
skill Matt (issue tracker, label triage, dokumen domain). Source otoritatif: package.json/lock,
prisma/schema.prisma+migrations, next.config.ts, eslint config+allowlist,
Dockerfile/Compose/entrypoint/workflows dan tests aktif.

Image GIS tidak menjalankan migrasi. Entrypoint web tetap pemilik SQL 20260719
dan 20260725. Entrypoint GIS hanya menunggu database, lalu image menjalankan
`bun run src/main.ts` dari `services/gis/`, sama dengan dev. Jangan memakai
`tsx` untuk GIS: decorator metadata hilang dan DI Nest kosong (guard → 500). Gate
deployment Wilkerstat tetap fail-closed: minimal satu versi ACTIVE yang punya Area.

<!-- SKILL-ROUTING:START -->
## Skills

`.claude/skills/` tidak ikut clone. Blok ini dirawat manual. Pakai skill hanya
jika terpasang. Pekerjaan di kolom kanan tetap dilakukan tanpa skill itu.

| Skill | Pekerjaan |
|---|---|
| `prisma-cli` | Migrasi, seed, `db push`, dan generate memakai skrip `package.json` serta `pnpm exec prisma`. `db:push` hanya untuk database development yang sengaja dipilih. |
| `prisma-client-api` | Query yang menyentuh relasi atau `$transaction` mengikuti `prisma/schema.prisma` dan tipe hasil Prisma 5. Jangan menyusunnya dari ingatan versi lain. |
| `shadcn` | Komponen registry mengikuti `components.json` dan pola yang sudah ada di `src/components/ui`. |
| `tanstack-query` | Query, mutasi, dan invalidasi cache memakai TanStack Query 5 pada pemanggilan yang sudah ada di `src/`. |
| `vercel-react-best-practices` | Performa Server/Client Component: hindari waterfall fetch, re-render yang tidak perlu, dan bundle klien yang memuat kerja server. |

### Skill di subfolder

`services/gis/.claude/skills/` juga tidak ikut clone. Skill di bawah hanya
berlaku jika terpasang dan sesi dibuka dari `services/gis/`.

| Folder | Skill | Pekerjaan |
|---|---|---|
| `services/gis/` | `nestjs-best-practices` | Module, controller, dan service mengikuti pola di `services/gis/src`, dengan validasi di boundary. |
| `services/gis/` | `prisma-cli`, `prisma-client-api` | Sama seperti baris root, untuk perintah Prisma dan query spasial service GIS. |

Service GIS tetap proses NestJS terpisah dari aplikasi Next di root. Skill
`nestjs-best-practices` tidak berlaku untuk `src/`. Jangan membuat module,
controller, atau guard Nest di aplikasi Next.
<!-- SKILL-ROUTING:END -->

## Agent skills

### Issue tracker

Issue dilacak di GitHub Issues repo `bpsprovkaltara/sigura` lewat `gh` CLI. Lihat `docs/agents/issue-tracker.md`.

### Triage labels

Lima label kanonik dipakai apa adanya: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. Lihat `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` dan `docs/adr/` di root repo, dibuat lazily oleh `/domain-modeling`. Lihat `docs/agents/domain.md`.


<!-- NEXT-AGENTS-MD-START -->[Next.js Docs Index]|root: ./node_modules/next/dist/docs|STOP. What you remember about Next.js is WRONG for this project. Always search docs and read before any task.|If docs missing, run this command first: npx @next/codemod agents-md --output AGENTS.md|01-app:{04-glossary.md}|01-app/01-getting-started:{01-installation.md,02-project-structure.md,03-layouts-and-pages.md,04-linking-and-navigating.md,05-server-and-client-components.md,06-fetching-data.md,07-mutating-data.md,08-caching.md,09-revalidating.md,10-error-handling.md,11-css.md,12-images.md,13-fonts.md,14-metadata-and-og-images.md,15-route-handlers.md,16-proxy.md,17-deploying.md,18-upgrading.md}|01-app/02-guides:{adopting-partial-prefetching.md,ai-agents.md,analytics.md,authentication-with-cache-components.md,authentication.md,backend-for-frontend.md,building.md,caching-without-cache-components.md,cdn-caching.md,ci-build-caching.md,content-security-policy.md,css-in-js.md,custom-server.md,data-security.md,debugging.md,deploying-to-platforms.md,draft-mode.md,environment-variables.md,forms.md,how-revalidation-works.md,incremental-static-regeneration-cache-components.md,incremental-static-regeneration.md,instant-navigation.md,instrumentation.md,interactive-apps.md,internationalization.md,json-ld.md,lazy-loading.md,local-development.md,mcp.md,mdx.md,memory-usage.md,migrating-to-cache-components.md,multi-tenant.md,multi-zones.md,offline-support.md,open-telemetry.md,optimizing-prefetching.md,package-bundling.md,ppr-platform-guide.md,prefetching.md,preserving-ui-state.md,preventing-flash-before-hydration.md,production-checklist.md,progressive-web-apps.md,public-static-pages.md,redirecting.md,rendering-philosophy.md,sass.md,scripts.md,self-hosting.md,server-actions.md,server-and-client-boundary.md,single-page-applications.md,static-exports.md,streaming.md,tailwind-v3-css.md,third-party-libraries.md,videos.md,view-transitions.md}|01-app/02-guides/client-side-data-fetching:{swr.md,tanstack-query.md}|01-app/02-guides/migrating:{app-router-migration.md,from-create-react-app.md,from-vite.md}|01-app/02-guides/testing:{cypress.md,jest.md,playwright.md,vitest.md}|01-app/02-guides/upgrading:{codemods.md,version-14.md,version-15.md,version-16.md}|01-app/03-api-reference:{07-edge.md,08-turbopack.md}|01-app/03-api-reference/01-directives:{use-cache-private.md,use-cache-remote.md,use-cache.md,use-client.md,use-server.md}|01-app/03-api-reference/02-components:{font.md,form.md,image.md,link.md,script.md}|01-app/03-api-reference/03-file-conventions/01-metadata:{app-icons.md,manifest.md,opengraph-image.md,robots.md,sitemap.md}|01-app/03-api-reference/03-file-conventions/02-route-segment-config:{dynamicParams.md,instant.md,maxDuration.md,preferredRegion.md,prefetch.md,runtime.md}|01-app/03-api-reference/03-file-conventions:{default.md,dynamic-routes.md,error.md,forbidden.md,instrumentation-client.md,instrumentation.md,intercepting-routes.md,layout.md,loading.md,mdx-components.md,middleware.md,not-found.md,page.md,parallel-routes.md,proxy.md,public-folder.md,route-groups.md,route.md,src-folder.md,template.md,unauthorized.md}|01-app/03-api-reference/04-functions:{after.md,cacheLife.md,cacheTag.md,catchError.md,connection.md,cookies.md,draft-mode.md,fetch.md,forbidden.md,generate-image-metadata.md,generate-metadata.md,generate-sitemaps.md,generate-static-params.md,generate-viewport.md,headers.md,image-response.md,io.md,next-request.md,next-response.md,next-root-params.md,not-found.md,permanentRedirect.md,redirect.md,refresh.md,revalidatePath.md,revalidateTag.md,unauthorized.md,unstable_cache.md,unstable_noStore.md,unstable_rethrow.md,updateTag.md,use-link-status.md,use-offline.md,use-params.md,use-pathname.md,use-report-web-vitals.md,use-router.md,use-search-params.md,use-selected-layout-segment.md,use-selected-layout-segments.md,userAgent.md}|01-app/03-api-reference/05-config/01-next-config-js:{adapterPath.md,allowedDevOrigins.md,appDir.md,assetPrefix.md,authInterrupts.md,basePath.md,cacheComponents.md,cacheHandlers.md,cacheLife.md,cacheMaxMemorySize.md,compress.md,crossOrigin.md,cssChunking.md,deploymentId.md,devIndicators.md,distDir.md,env.md,expireTime.md,exportPathMap.md,generateBuildId.md,generateEtags.md,headers.md,htmlLimitedBots.md,httpAgentOptions.md,images.md,incrementalCacheHandlerPath.md,inlineCss.md,instrumentationClientInject.md,logging.md,mdxRs.md,onDemandEntries.md,optimizePackageImports.md,output.md,outputHashSalt.md,pageExtensions.md,partialPrefetching.md,poweredByHeader.md,prefetchInlining.md,productionBrowserSourceMaps.md,proxyClientMaxBodySize.md,reactCompiler.md,reactMaxHeadersLength.md,reactStrictMode.md,redirects.md,rewrites.md,sassOptions.md,serverActions.md,serverComponentsHmrCache.md,serverExternalPackages.md,staleTimes.md,staticGeneration.md,supportsImmutableAssets.md,taint.md,trailingSlash.md,transpilePackages.md,turbopack.md,turbopackChunking.md,turbopackFileSystemCache.md,turbopackIgnoreIssue.md,turbopackLocalPostcssConfig.md,turbopackMemoryEviction.md,turbopackRustReactCompiler.md,typedRoutes.md,typescript.md,urlImports.md,useLightningcss.md,useOffline.md,useTypeScriptCli.md,webVitalsAttribution.md,webpack.md}|01-app/03-api-reference/05-config:{02-typescript.md,03-eslint.md}|01-app/03-api-reference/06-cli:{create-next-app.md,next.md}|01-app/03-api-reference/07-adapters:{01-configuration.md,02-creating-an-adapter.md,03-api-reference.md,04-testing-adapters.md,05-routing-with-next-routing.md,06-implementing-ppr-in-an-adapter.md,07-runtime-integration.md,08-invoking-entrypoints.md,09-output-types.md,10-routing-information.md,11-use-cases.md,12-immutable-static-assets.md}|02-pages/01-getting-started:{01-installation.md,02-project-structure.md,04-images.md,05-fonts.md,06-css.md,11-deploying.md}|02-pages/02-guides:{analytics.md,authentication.md,babel.md,ci-build-caching.md,content-security-policy.md,css-in-js.md,custom-server.md,debugging.md,draft-mode.md,environment-variables.md,forms.md,incremental-static-regeneration.md,instrumentation.md,internationalization.md,lazy-loading.md,mdx.md,multi-zones.md,open-telemetry.md,package-bundling.md,post-css.md,preview-mode.md,production-checklist.md,redirecting.md,sass.md,scripts.md,self-hosting.md,static-exports.md,tailwind-v3-css.md,third-party-libraries.md}|02-pages/02-guides/migrating:{app-router-migration.md,from-create-react-app.md,from-vite.md}|02-pages/02-guides/testing:{cypress.md,jest.md,playwright.md,vitest.md}|02-pages/02-guides/upgrading:{codemods.md,version-10.md,version-11.md,version-12.md,version-13.md,version-14.md,version-9.md}|02-pages/03-building-your-application/01-routing:{01-pages-and-layouts.md,02-dynamic-routes.md,03-linking-and-navigating.md,05-custom-app.md,06-custom-document.md,07-api-routes.md,08-custom-error.md}|02-pages/03-building-your-application/02-rendering:{01-server-side-rendering.md,02-static-site-generation.md,04-automatic-static-optimization.md,05-client-side-rendering.md}|02-pages/03-building-your-application/03-data-fetching:{01-get-static-props.md,02-get-static-paths.md,03-get-server-side-props.md,05-client-side.md}|02-pages/03-building-your-application/06-configuring:{12-error-handling.md}|02-pages/04-api-reference:{06-edge.md,08-turbopack.md}|02-pages/04-api-reference/01-components:{font.md,form.md,head.md,image-legacy.md,image.md,link.md,script.md}|02-pages/04-api-reference/02-file-conventions:{instrumentation.md,proxy.md,public-folder.md,src-folder.md}|02-pages/04-api-reference/03-functions:{catchError.md,get-initial-props.md,get-server-side-props.md,get-static-paths.md,get-static-props.md,next-request.md,next-response.md,use-params.md,use-report-web-vitals.md,use-router.md,use-search-params.md,userAgent.md}|02-pages/04-api-reference/04-config/01-next-config-js:{adapterPath.md,allowedDevOrigins.md,assetPrefix.md,basePath.md,bundlePagesRouterDependencies.md,compress.md,crossOrigin.md,deploymentId.md,devIndicators.md,distDir.md,env.md,exportPathMap.md,generateBuildId.md,generateEtags.md,headers.md,httpAgentOptions.md,images.md,logging.md,onDemandEntries.md,optimizePackageImports.md,output.md,pageExtensions.md,poweredByHeader.md,productionBrowserSourceMaps.md,proxyClientMaxBodySize.md,reactStrictMode.md,redirects.md,rewrites.md,serverExternalPackages.md,trailingSlash.md,transpilePackages.md,turbopack.md,turbopackChunking.md,typescript.md,urlImports.md,useLightningcss.md,useTypeScriptCli.md,webVitalsAttribution.md,webpack.md}|02-pages/04-api-reference/04-config:{01-typescript.md,02-eslint.md}|02-pages/04-api-reference/05-cli:{create-next-app.md,next.md}|02-pages/04-api-reference/06-adapters:{01-configuration.md,02-creating-an-adapter.md,03-api-reference.md,04-testing-adapters.md,05-routing-with-next-routing.md,06-runtime-integration.md,07-invoking-entrypoints.md,08-output-types.md,09-routing-information.md,10-use-cases.md}|03-architecture:{accessibility.md,fast-refresh.md,nextjs-compiler.md,supported-browsers.md}|04-community:{01-contribution-guide.md,02-rspack.md}<!-- NEXT-AGENTS-MD-END -->
