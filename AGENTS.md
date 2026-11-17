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

Versi dan tech stack: lihat `docs/architecture.md` (bagian Tech stack) dan `README.md`.
NestJS hanya di `services/gis/` — jangan terapkan pola Nest pada aplikasi Next di `src/`.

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

Lapisan target, proxy GIS, raw SQL spasial, dan kontrak lint: lihat `docs/architecture.md`.
Browser tidak pernah memegang `GIS_API_KEY`.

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
terpasang boleh membantu; kolega menyelesaikan pekerjaan lewat perintah dan
proses di repo ini.

- Pahami konteks dari kode, test, package script, dan diff. Cari dulu; baca
  file besar utuh hanya bila perlu.
- Perilaku version-sensitive Next.js 16.3.3, React 19.2.8, Prisma 5, Dexie:
  rujuk dokumentasi resmi versi aktif. NestJS 10 hanya bila menyentuh
  `services/gis/`. Jangan menerapkan contoh major version lain.
- Fitur/bug: mulai dari test yang gagal, implementasi minimal, lalu refactor.
  **Jangan mengubah test hanya untuk menyembunyikan defect.**
- Fungsi kecil, error eksplisit, data immutable. Jangan mutasi object/array
  dari caller. Kerjakan hanya file dalam tugas; jangan timpa working tree orang lain.
- Ikuti heading dokumen. `PRODUCT.md` dan `DESIGN.md` di root; dokumen durabel
  lain di `docs/`. Artefak sesi tidak di-commit.
- Networked tools read-only secara default; mutasi resource eksternal butuh
  persetujuan eksplisit.
- Perubahan kode web: tes relevan plus `pnpm lint` dan `pnpm type-check` bila
  menyentuh tipe/lint ([Verifikasi](#verifikasi)). Laporkan perintah yang tidak
  dijalankan dan alasannya.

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

- `README.md` — peta dokumentasi
- `PRODUCT.md` — fakta produk
- `DESIGN.md` — bahasa visual
- `docs/architecture.md` — lapisan, proxy GIS, lint
- `docs/api.md` — kontrak API
- `docs/database.md` — skema dan PostGIS
- `docs/development.md` — setup dan skrip
- `docs/testing.md` — DB uji, akun uji, E2E web
- `docs/operations.md` — deploy, entrypoint, Wilkerstat gate
- `docs/setup/` — HTTPS lokal, ikon PWA
- `docs/agents/` — issue tracker, triage, domain docs
- `services/gis/README.md` — service Nest GIS
- `nginx/README.md` — Nginx opsional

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
