# Panduan Claude untuk SIGURA

Panduan ini berlaku untuk seluruh repository SIGURA dan berdiri sendiri. SIGURA adalah platform pengumpulan data spasial V2. Selalu mulai dari working copy aktif, termasuk file untracked yang relevan; repository dapat berisi banyak perubahan paralel, sehingga jangan mengembalikan, menghapus, atau “merapikan” perubahan yang tidak berada dalam scope.

## Sumber kebenaran

Jika dokumen dan implementasi berbeda, gunakan hierarki berikut:

1. Kontrak runtime: `package.json`, `services/gis/package.json`, `bun.lock`, serta konfigurasi TypeScript.
2. Kontrak data: `prisma/schema.prisma` dan migrasi di `prisma/migrations/`.
3. Implementasi dan test aktif: `src/`, `services/gis/src/`, `scripts/`, dan file test berdampingan.
4. Operasional: `docker-compose.yml`, Dockerfile, entrypoint, dan `.github/workflows/`.
5. Konteks desain/runbook: `plans/ARSITEKTUR_SIGURA_V2.md`, `docs/README.md`, `docs/CI_CD_SETUP.md`, dan `docs/deployment/V1_RETIREMENT.md`.

File pada working copy mengalahkan asumsi dari `HEAD`. Dokumen desain dapat menjelaskan niat, tetapi package scripts, schema, migration, test, dan kode aktif menentukan perilaku nyata.

## Stack dan arsitektur

- Bun adalah runtime dan package manager utama.
- Next.js 16 + React 19 menangani UI, session, form, submission, review, ekspor, dan PWA.
- NestJS 10 di `services/gis/` menangani API Wilkerstat, Area, polygon, dan data tematik.
- PostgreSQL + PostGIS + Prisma 5 menjadi persistence bersama.
- JSON Schema/rjsf menjadi kontrak form; shadcn/Radix menjadi komponen UI.
- MapLibre menampilkan peta; operasi geometri persisten dikerjakan PostGIS.
- Dexie menyimpan outbox V2 dan snapshot offline enumerator.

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

`src/app/api/gis/[...path]/route.ts` adalah proxy Next ke GIS. Proxy mengambil session token httpOnly, meneruskannya sebagai Bearer token, dan menambahkan `GIS_API_KEY` hanya di server bila tersedia. Jangan membuat client browser memanggil GIS langsung atau mengirim secret ke JavaScript klien.

## Model domain dan alur

Rantai inti:

```text
Project → Form → FormVersion (immutable) → Submission
```

1. Admin membuat `Project`, anggota, `Form`, geoConfig, mode, dan assignment.
2. Publish menghasilkan `FormVersion` immutable berisi schema/uiSchema/builderConfig.
3. Enumerator menerima assignment dan snapshot versi yang dipin; submission publik berjalan online.
4. Server memvalidasi envelope dan jawaban terhadap `FormVersion` tersebut, bukan versi terbaru.
5. Server menetapkan metadata, mendeteksi Area, membentuk geometri, lalu menyimpan `Submission`, `Attachment`, dan `StatusLog`.
6. Review, dashboard, ekspor, dan peta selalu membaca jawaban bersama schema versi asal.

`ProjectMember` adalah RBAC per kegiatan. `Assignment` mengikat user × form × area. Jangan menggantinya dengan role global, slug dari klien, atau lookup form terbaru.

## Invariant yang wajib dijaga

- `FormVersion` yang sudah dipublikasikan tidak boleh diedit atau dihapus. Perubahan form berarti publish versi baru.
- `Submission.formVersionId` selalu dipin dan tidak boleh diretarget.
- Wilkerstat selalu versioned melalui `WilkerstatVersion`; query `Area`, cascade jawaban, geometri, dan metadata submission harus memakai versi yang tepat.
- Snapshot `Area` operasional berbeda dari registry dan batch impor. Batch historis immutable; reimport membuat batch baru dan menandai batch lama superseded.
- Raw query spasial hanya berada pada modul spasial: `src/modules/spatial/` di web dan repository/service spasial Area/Wilkerstat di GIS. Jangan menaruh SQL PostGIS di page, component, controller, atau modul bisnis lain.
- Raw SQL parameterized adalah default. Varian `Unsafe` terbatas pada DDL/tooling dengan input terkontrol dan perlu review khusus.
- Server menentukan project, user, status, versi, dan geometri; jangan mengambil metadata otoritatif dari `Submission.data`.
- PostGIS, constraint unik, dan index GIST adalah bagian kontrak runtime.
- Route publik, enumerator, admin, dan konsumen GIS eksternal adalah trust boundary yang berbeda.

## Wilkerstat, readiness, dan V1

Deployment readiness mewajibkan sedikitnya satu `WilkerstatVersion` berstatus `ACTIVE` dengan baris `Area`. Workflow harus fail-closed bila syarat ini tidak terpenuhi. Master Wilkerstat diimpor melalui workflow GIS yang disetujui; jangan membuat deployment mengimpor data lama atau membuat fallback area sintetis.

Jangan menghidupkan kembali V1 dalam bentuk apa pun: model/tabel `Business` atau `SLSBoundary`, route/page/component lama, sync atau IndexedDB lama, fallback spasial lama, maupun migration tooling satu kali yang sudah dipensiunkan.

Audit retirement aman dibaca:

```bash
bun scripts/retire-v1.ts
```

Jangan menjalankan mode `--apply`. Operasi itu hanya untuk operator berwenang dalam maintenance window, setelah backup database tervalidasi dan restore test berhasil, dan tidak boleh menjadi bagian CI/deploy otomatis.

## Offline outbox dan replay

`SiguraOutboxDB` adalah outbox V2 secara produk; versi schema Dexie internal boleh bertambah. Pertahankan aturan berikut:

- Row baru wajib mempunyai `ownerUserId`, `formVersionId`, dan UUID `clientSubmissionId`.
- Sync hanya memproses row yang `ownerUserId`-nya sama dengan user aktif; row user lain dilewati.
- Idempotency server memakai `(submittedById, clientSubmissionId)`.
- Replay identik sukses dengan ID submission yang sama. ID yang dipakai untuk `FormVersion` berbeda menghasilkan conflict non-retryable.
- Network failure dan 5xx dibiarkan pending. 4xx diklasifikasikan; data lama tanpa identitas lengkap menjadi blocked dan dapat diekspor, bukan ditebak.
- Snapshot form immutable dan cache area harus bertahan pada cold relaunch offline.

## Boundary keamanan

- Validasi setiap boundary dengan Zod, class-validator, JSON Schema/AJV, dan parser berlimit sesuai jenis input.
- `JwtGuard` memverifikasi token session NextAuth untuk operasi internal/admin GIS dan menegakkan role `ADMIN`.
- `ApiKeyGuard` menangani konsumen eksternal: hash SHA-256 header `X-API-Key`, cocokkan ke `ApiClient.keyHash`, dan tolak key unknown/nonaktif.
- JWT dan API key bukan fallback satu sama lain. Secret kosong harus menyebabkan penolakan aman.
- Jangan hardcode atau mencatat token, cookie, password, API key, maupun data sensitif.
- Authentication harus diikuti authorization per project/form/assignment.
- Endpoint publik perlu rate limit dan response aman; detail error hanya pada log server.
- Batasi body, upload, archive entry, koordinat, dan kompleksitas geometri sebelum parsing/persistence.

## Cara kerja Claude dan dokumentasi framework

- Inspeksi kode, test, package script, dan diff sebelum mengusulkan perubahan. Jangan mengandalkan ingatan umum bila bukti lokal tersedia.
- Untuk perilaku version-sensitive Next.js 16, React 19, Bun, NestJS 10, Prisma 5, Dexie, atau library lain, gunakan dokumentasi resmi/Context7 melalui kemampuan docs-lookup bila tersedia. Catat versi yang diverifikasi dan jangan menerapkan contoh dari major version lain.
- Gunakan skill/agent khusus hanya bila membantu scope yang diberikan. Berikan ownership file yang jelas dan jangan biarkan worker mengubah file di luar scope.
- Rencanakan perubahan kompleks, tulis test gagal lebih dahulu untuk bug/fitur, implementasikan minimal, lalu refactor.
- Jaga data immutable, fungsi kecil, error eksplisit, dan validasi pada boundary.
- Gunakan `rg`/`rg --files` untuk pencarian dan patch terarah untuk edit. Jangan membuat top-level doc baru bila lokasi dokumentasi proyek sudah tersedia.
- Treat networked tools as read-only kecuali pengguna secara eksplisit menyetujui perubahan eksternal.

Perintah pengembangan:

```bash
bun install --frozen-lockfile
bun run dev
bun run dev:gis
bun run dev:all
bunx prisma generate
bun run setup:postgis
```

`bun run db:push` hanya untuk database development yang sengaja dipilih. Produksi menggunakan migrasi aditif yang direview; jangan mengaktifkan schema sync destruktif pada entrypoint.

## Verifikasi web

Jalankan dari root repository:

```bash
bun test src tests
bun test src tests --coverage
bun run lint
bunx tsc --noEmit
bun run build
```

Pilih subset terfokus saat iterasi, lalu jalankan suite relevan sebelum selesai. `package.json` belum menyediakan script Playwright/E2E web; lakukan smoke test eksplisit untuk alur browser kritis atau tambahkan harness bila masuk scope. Jangan mengklaim E2E web lulus tanpa command/harness nyata.

## Verifikasi GIS

Perintah GIS terpisah dari web:

```bash
bun run --cwd services/gis typecheck
bun run --cwd services/gis test
bun run --cwd services/gis test:integration
bun run --cwd services/gis test:e2e
bun run --cwd services/gis test:coverage
```

Test GIS membuat database integrasi dan memerlukan PostgreSQL/PostGIS. Pastikan URL menunjuk database disposable, bukan development bersama atau production.

## Matriks test

| Area perubahan | Verifikasi minimum |
|---|---|
| Utility/component/server logic web | test terfokus, suite web, lint, typecheck |
| Form dan submission | schema invalid/valid, version pin, mode, auth, area, attachment, status |
| Dexie/outbox | isolasi per-user, blocked legacy row, retry 4xx/5xx/network, replay idempoten, cold relaunch |
| Prisma/PostGIS | generate client, migration pada DB disposable, constraint/index, query spasial terfokus |
| Parser/service/controller GIS | typecheck dan unit test terfokus |
| Registry/release Wilkerstat | integration test untuk readiness, transaksi, lock, batch current/superseded |
| HTTP GIS | E2E 401/403/sukses untuk JWT admin dan API key aktif/nonaktif; limit upload |
| UI browser kritis | smoke login, publish, pengisian, offline→online, review, ekspor, peta |

Target coverage kode baru atau berubah adalah sekurang-kurangnya 80% untuk lines/functions/statements yang relevan. Ukur dan laporkan angka nyata. `services/gis/bunfig.toml` memiliki threshold untuk scope GIS yang dihitung, tetapi web belum memiliki gate coverage global; jangan menyatakan seluruh repository atau CI bergate 80% bila tidak terbukti.

## Definition of Done

Sebelum menyatakan selesai:

- requirement sudah terpenuhi dan invariant versioning, spatial, offline, serta security tetap utuh;
- test relevan sudah ditulis/diperbarui dan lulus;
- lint/typecheck/build/integration/E2E yang relevan dijalankan, atau keterbatasannya disebutkan;
- coverage kode baru/berubah ditargetkan ≥80% dan hasil aktual dilaporkan tanpa klaim gate palsu;
- perubahan data memakai migrasi aditif dan divalidasi pada database disposable;
- auth, input validation, rate limit, secret, dan error exposure sudah direview;
- dokumentasi/runbook yang terdampak selaras dengan runtime;
- `git diff --check` bersih dan seluruh diff akhir sudah dibaca.

Jangan menjalankan `git reset --hard`, `git clean`, checkout destruktif, `rm -rf`, drop database/table, retirement `--apply`, atau overwrite perubahan orang lain. Jangan commit, push, merge, publish, release, mengubah credential, atau memodifikasi resource eksternal tanpa permintaan serta persetujuan eksplisit.

## Graphify

Knowledge graph tersedia di `graphify-out/`. Sebelum menjawab pertanyaan arsitektur, baca `graphify-out/GRAPH_REPORT.md`; bila `graphify-out/wiki/index.md` tersedia, gunakan wiki sebagai navigator. Bandingkan commit report dengan `git rev-parse HEAD` dan anggap graph sebagai petunjuk bila working copy lebih baru. Setelah mengubah **kode** (bukan hanya dokumentasi), perbarui graph:

```bash
python3 -c "from graphify.watch import _rebuild_code; from pathlib import Path; _rebuild_code(Path('.'))"
```

<!-- SKILL-ROUTING:START -->
## Skill Routing

Katalog lengkap ada di level user dan tidak dipangkas. Blok ini cuma menunjuk
yang relevan untuk repo ini. Regenerasi: `/skill-routing`.
Terakhir diperbarui: 2026-07-28

### NOW
| Skill | Untuk apa di repo ini | Frasa pemicu |
|---|---|---|
| `everything-claude-code:postgres-patterns` | PostGIS: query spasial SLS, indeks geometri, impor wilkerstat berversi | "query peta lambat", "index spasial", "impor wilkerstat" |
| agent `everything-claude-code:database-reviewer` | migrasi PostGIS dan jalur Business/SLS berversi rawan merusak data | "review migrasi", "cek schema", "jalur versi master" |
| agent `everything-claude-code:security-reviewer` | riwayat nyata: CSV formula injection di export, kredensial default, submission publik | "cek keamanan", "export aman?", "form publik bisa disalahgunakan" |
| `superpowers:systematic-debugging` | bug outbox offline dan replay sulit direproduksi tanpa isolasi bertahap | "kenapa gagal sinkron", "outbox nyangkut", "data enumerator hilang" |
| `claude-in-chrome` | `CLAUDE.md` mewajibkan verifikasi web dan verifikasi GIS di browser | "cek di browser", "verifikasi peta", "screenshot halaman" |
| `everything-claude-code:docker-patterns` | compose + nginx + certs + entrypoint, dua service (web dan `services/gis`) | "docker gagal", "compose error", "nginx 502" |
| `everything-claude-code:deployment-patterns` | deployment HTTPS lokal, `Makefile`, backup DB | "deploy gagal", "setup https", "backup db" |
| `impeccable` | form builder dan review queue punya beban kognitif tinggi | "rapikan builder", "UX form ribet", "polish halaman" |
| agent `everything-claude-code:typescript-reviewer` | boundary rjsf ↔ zod ↔ Prisma banyak `unknown` | "review tipe", "schema form nggak cocok" |
| `superpowers:writing-plans` | repo punya direktori `plans/` dan spec impor yang ditulis dulu | "buat plan", "tulis spec", "rencana impor" |
| `everything-claude-code:build-fix` | Bun + Next + dua service, build gampang pecah | "build gagal", "typecheck merah" |
| `graphify` | `graphify-out/` ada; domain lebar (form engine, GIS, outbox) | "rebuild graph", "peta kode" |
| `superpowers:verification-before-completion` | DoD + matriks test + verifikasi GIS terpisah di `CLAUDE.md` | "sudah selesai?", "cek DoD" |

### LATER
- `dataviz` — aktifkan saat dashboard submission menambah chart; sekarang visualisasi dominan berupa peta.
- `everything-claude-code:test-coverage` — aktifkan kalau test dijalankan lewat runner ber-coverage, bukan script ad-hoc `test:*`.
- `everything-claude-code:e2e-testing` — aktifkan kalau Playwright dipasang sebagai suite, bukan verifikasi browser manual.
- `ui-ux-pro-max` — aktifkan saat merancang halaman baru dari nol.
- `everything-claude-code:accessibility` — aktifkan saat audit form self-submission publik.
- agent `everything-claude-code:performance-optimizer` — aktifkan kalau pemuatan batas SLS per viewport melewati budget waktu.
- `commit-commands:commit` — aktifkan kalau repo pindah ke Conventional Commits konsisten; riwayat sekarang campuran.
- `everything-claude-code:opensource-pipeline` — aktifkan kalau SIGURA dirilis publik.

### NEVER
Bahasa lain (Go, Rust, Java/Spring, Kotlin, C++, C#, Python, Perl, Dart/Flutter, Swift), mobile native, framework frontend lain (Vue, Svelte, Angular, Laravel, Django), domain bisnis lain (healthcare, finance, energy, customs, investor/market research, web3/DeFi) — tetap terpasang untuk proyek lain.

### BROKEN
- `everything-claude-code:docs-lookup` (agent) — frontmatter `tools:` menyebut `mcp__context7__*`, nama nyata di harness `mcp__plugin_everything-claude-code_context7__*`; agent tidak bisa memanggil MCP-nya.
- `~/.claude/skills/learned/` — direktori kosong tanpa `SKILL.md`, tidak pernah termuat.
- Sebagian besar command `everything-claude-code:*` (mis. `jira`, `instinct-*`, `pm2`) tidak punya `description`, jadi tidak pernah tersaring otomatis — panggil eksplisit atau abaikan.
<!-- SKILL-ROUTING:END -->
