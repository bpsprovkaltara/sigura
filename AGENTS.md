# Panduan Agent SIGURA

Panduan ini berlaku untuk seluruh repository SIGURA. Tujuannya adalah menjaga platform pengumpulan data spasial V2 tetap konsisten, aman, dan dapat dioperasikan. Selalu inspeksi working copy yang sedang aktif, termasuk file untracked yang relevan; jangan menganggap `HEAD` sebagai kondisi terbaru dan jangan menimpa perubahan milik orang lain.

## Sumber kebenaran

Gunakan urutan berikut saat fakta berbeda:

1. Kontrak runtime pada `package.json`, `services/gis/package.json`, `bun.lock`, dan konfigurasi TypeScript.
2. Model serta kontrak data pada `prisma/schema.prisma` dan migrasi di `prisma/migrations/`.
3. Implementasi aktif pada `src/`, `services/gis/src/`, `scripts/`, dan test yang berdampingan dengan kode.
4. Kontrak operasional pada `docker-compose.yml`, `Dockerfile`, entrypoint, serta `.github/workflows/`.
5. Dokumen arsitektur dan runbook pada `plans/` dan `docs/`; perbarui dokumen bila sudah tertinggal dari runtime.

Working copy aktif mengalahkan asumsi dari riwayat Git. Jangan menghapus atau mengembalikan file modified, deleted, maupun untracked tanpa memahami tujuan perubahan tersebut.

## Sistem dan arsitektur

SIGURA adalah platform pengumpulan data spasial generik, bukan aplikasi CRUD usaha.

- Runtime dan package manager utama: Bun.
- Aplikasi utama: Next.js 16 + React 19 di `src/`.
- Service GIS: NestJS 10 di `services/gis/`.
- Persistence: PostgreSQL + PostGIS + Prisma 5.
- Form engine: JSON Schema melalui rjsf; UI dibangun dengan komponen shadcn/Radix.
- Peta: MapLibre. Data wilayah dan geometri memakai PostGIS.
- Offline enumerator: Dexie outbox V2 dan snapshot form/wilayah.
- Next dan GIS berbagi database, tetapi mempunyai boundary proses dan autentikasi sendiri.

Arsitektur logis:

```text
Browser
  ├─ Next.js 16: UI, session, form, submission, review, export
  │    └─ /api/gis/[...path] ── proxy server-side ──┐
  └─ tidak pernah memegang GIS_API_KEY              │
                                                    ▼
                                         NestJS GIS service
                                          ├─ Wilkerstat
                                          ├─ Area
                                          └─ data tematik
                                                    │
                                                    ▼
                                      PostgreSQL + PostGIS + Prisma
```

Browser mengakses GIS melalui `src/app/api/gis/[...path]/route.ts`. Proxy Next meneruskan token session sebagai Bearer JWT/JWE dan, bila dikonfigurasi, menambahkan `GIS_API_KEY` hanya di server. Jangan menghubungkan browser langsung ke service GIS atau membocorkan API key ke bundle klien.

## Model domain dan alur data

Alur inti yang tidak boleh diputus:

```text
Project → Form → FormVersion (immutable) → Submission
```

Alur lengkap:

1. Admin membuat `Project` dan `Form`, lalu mengatur mode, geoConfig, serta assignment.
2. Publish membuat `FormVersion` baru. Versi yang sudah dipublikasikan immutable; perubahan berikutnya harus menghasilkan versi baru.
3. Enumerator memakai assignment dan snapshot `FormVersion` yang dipin. Pengguna publik mengirim secara online melalui endpoint publik.
4. Server memvalidasi envelope, jawaban terhadap schema versi yang dipin, hak akses, mode, lokasi, dan wilayah.
5. `Submission` menyimpan `formVersionId`, data, geometri, status, mode, serta versi Wilkerstat yang relevan. Attachment dan `StatusLog` tetap terpisah.
6. Review mengubah status melalui alur auditable; dashboard, ekspor, dan peta membaca submission bersama schema versi asalnya.

`ProjectMember` mengatur RBAC per kegiatan. `Assignment` mengikat enumerator × form × area. Jangan mengganti relasi ini dengan role global atau form “terbaru”.

## Invariant implementasi

- `FormVersion` yang sudah dipublikasikan tidak boleh diedit atau dihapus. Validasi dan rendering submission historis selalu memakai versi yang dipin.
- Wilkerstat selalu versioned melalui `WilkerstatVersion`. `Area` harus dibaca dari version yang tepat; jangan mencampur kode atau hierarchy lintas semester.
- Snapshot `Area` operasional berbeda dari registry/batch impor. Reimport menghasilkan batch baru; jangan mengubah batch historis diam-diam.
- Raw query spasial hanya boleh berada di modul spasial: `src/modules/spatial/` untuk aplikasi web dan komponen repository/service spasial Wilkerstat/Area di GIS. Jangan menaruh SQL PostGIS di page, component, controller, atau modul bisnis lain.
- Akses raw SQL harus parameterized. Penggunaan `Unsafe` hanya untuk tooling atau DDL yang inputnya dikontrol dan wajib direview khusus.
- Metadata server tidak boleh dipercaya dari `Submission.data`; server menetapkan sendiri project, user, status, versi, dan geometri.
- PostGIS dan index GIST adalah bagian kontrak runtime, bukan optimasi opsional.
- Route publik, enumerator, admin, dan konsumen GIS eksternal memiliki trust boundary berbeda; jangan menyamakan kebijakan auth atau rate limit-nya.

## Wilkerstat dan deployment readiness

Sebuah release belum siap dideploy bila tidak ada sedikitnya satu `WilkerstatVersion` berstatus `ACTIVE` yang mempunyai baris `Area`. Gate ini hidup pada workflow deployment dan harus tetap fail-closed. Impor master dilakukan melalui workflow GIS yang disetujui, bukan disisipkan sebagai fallback deployment.

Jangan menghidupkan kembali V1: model atau tabel `Business`/`SLSBoundary`, pipeline sync lama, IndexedDB lama, route/page/component lama, fallback spasial V1, atau script migrasi satu kali yang sudah dipensiunkan. `scripts/retire-v1.ts` tanpa flag adalah audit read-only. Mode `--apply` bersifat destruktif dan hanya boleh dilakukan operator dalam maintenance window setelah backup tervalidasi serta restore test berhasil; jangan jalankan dari agent atau CI.

## Offline dan idempotensi

`SiguraOutboxDB` adalah outbox V2 secara produk; nomor schema internal Dexie dapat terus naik. Aturan yang wajib dipertahankan:

- Setiap row baru memiliki `ownerUserId`, `formVersionId`, dan UUID `clientSubmissionId`.
- Sinkronisasi hanya memproses row milik user aktif. Row user lain dilewati, bukan dipindah atau dihapus.
- Replay memakai pasangan `(submittedById, clientSubmissionId)` sebagai idempotency key.
- Replay identik mengembalikan submission yang sama; reuse ID untuk `FormVersion` lain menghasilkan conflict non-retryable.
- Network error dan 5xx tetap pending; 4xx diklasifikasikan secara eksplisit. Data legacy yang tidak lengkap diblokir dan dapat diekspor, bukan ditebak atau di-upgrade diam-diam.
- Snapshot form immutable serta cache area harus membuat cold relaunch offline tetap memakai versi yang dipin.

## Boundary keamanan

- Validasi semua input pada system boundary dengan Zod, class-validator, JSON Schema/AJV, atau parser terikat ukuran sesuai konteks.
- Endpoint internal/mutasi GIS memakai `JwtGuard`: token NextAuth diverifikasi dan operasi admin harus benar-benar ber-role `ADMIN`.
- Endpoint konsumen eksternal memakai `ApiKeyGuard`: baca `X-API-Key`, hash SHA-256, cocokkan `ApiClient.keyHash`, dan tolak key yang tidak dikenal atau nonaktif.
- Jangan menukar JWT dan API key, jangan membuat fallback “allow” saat secret kosong, dan jangan mencatat token, cookie, password, atau API key.
- Simpan secret di environment. Jangan hardcode credential atau nilai default produksi.
- Terapkan authorization per project/form selain authentication. Session valid saja tidak cukup.
- Endpoint publik harus rate-limited dan memberi error aman; detail diagnostik hanya untuk log server.
- Validasi upload, nama file/archive, koordinat, jumlah titik geometri, ukuran body, dan tipe konten sebelum persistence.

## Cara kerja Codex dan RTK

- Inspeksi sebelum mengedit. Gunakan `rg`/`rg --files` untuk pencarian dan `apply_patch` untuk perubahan manual.
- Semua perintah shell harus diprefix `rtk`, termasuk Git, Bun, Prisma, dan pemeriksaan dokumen.
- Untuk fitur atau bug, mulai dari test yang gagal, buat implementasi minimal, lalu refactor. Jangan mengubah test hanya untuk menyembunyikan defect.
- Jaga fungsi kecil, error eksplisit, dan data immutable. Jangan memutasi object/array yang diterima dari caller.
- Kerjakan hanya file dalam ownership task. Repo dapat sangat dirty; jangan merapikan perubahan yang tidak diminta.
- Networked tools bersifat read-only secara default. Memodifikasi resource eksternal memerlukan persetujuan eksplisit.

Perintah pengembangan yang tersedia:

```bash
rtk bun install --frozen-lockfile
rtk bun run dev
rtk bun run dev:gis
rtk bun run dev:all
rtk bunx prisma generate
rtk bun run setup:postgis
```

`bun run db:push` hanya untuk database development yang sengaja dipilih. Produksi memakai migrasi aditif terkontrol; jangan menjalankan schema sync destruktif di entrypoint.

## Verifikasi web

Jalankan dari root repository dan pilih yang proporsional dengan perubahan:

```bash
rtk bun test src tests
rtk bun test src tests --coverage
rtk bun run lint
rtk bunx tsc --noEmit
rtk bun run build
```

Belum ada script Playwright/E2E web yang dipelihara di `package.json`. Untuk perubahan alur browser kritis, lakukan smoke test eksplisit atau tambahkan harness dalam scope task; jangan mengklaim E2E web lulus bila tidak dijalankan.

## Verifikasi GIS

Perintah GIS sengaja dipisahkan dari web:

```bash
rtk bun run --cwd services/gis typecheck
rtk bun run --cwd services/gis test
rtk bun run --cwd services/gis test:integration
rtk bun run --cwd services/gis test:e2e
rtk bun run --cwd services/gis test:coverage
```

Test GIS menyiapkan database integrasi terpisah dan memerlukan PostgreSQL/PostGIS yang dapat diakses. Jangan mengarahkannya ke database development bersama atau production.

## Matriks test

| Perubahan | Verifikasi minimum |
|---|---|
| Utility/component/server logic web | test terfokus, lalu `bun test src tests`; lint dan typecheck |
| Form/schema/submission | unit schema + alur publish/version pin + auth/mode + replay idempoten |
| Offline/Dexie | test policy per-user, row blocked, retry 4xx/5xx/network, dan smoke cold relaunch |
| Prisma/migrasi/PostGIS | review SQL, generate client, test pada DB disposable, cek index/constraint dan rollback operasional |
| Controller/parser/service GIS | typecheck + test unit terfokus |
| Registry/release Wilkerstat | `test:integration`, termasuk readiness, transaksi, lock, dan batch superseded |
| Boundary HTTP GIS | `test:e2e`, termasuk 401/403, JWT admin, API key aktif/nonaktif, limit upload |
| UI browser kritis | smoke login, publish, pengisian, offline→online, review, ekspor, dan peta yang terdampak |

Target coverage untuk kode baru atau berubah adalah sekurang-kurangnya 80% pada lines/functions/statements yang relevan. Ukur scope yang benar dan laporkan hasil nyata. `services/gis/bunfig.toml` menetapkan threshold untuk scope GIS yang dihitung, tetapi repository web belum mempunyai gate coverage global; jangan mengklaim 80% seluruh repo atau gate CI yang tidak ada.

## Definition of Done

Perubahan selesai hanya bila:

- requirement terpenuhi tanpa melanggar invariant domain, versioning, offline, atau security;
- test yang relevan ditambah/diperbarui dan benar-benar lulus;
- lint, typecheck, build, integration, atau E2E yang relevan sudah dijalankan, atau keterbatasannya dilaporkan jelas;
- target coverage ≥80% untuk kode baru/berubah diukur secara jujur;
- migrasi bersifat aditif, tervalidasi pada database disposable, dan tidak menghidupkan V1;
- tidak ada secret, data sensitif, SQL injection, bypass auth, atau error detail bocor;
- dokumentasi/runbook yang terdampak selaras dengan runtime;
- `rtk git diff --check` bersih dan diff akhir direview.

Jangan menjalankan `git reset --hard`, `git clean`, checkout destruktif, penghapusan recursive, drop database/table, retirement `--apply`, atau overwrite perubahan orang lain. Jangan membuat commit, push, merge, release, atau perubahan resource eksternal tanpa permintaan dan persetujuan eksplisit.

## Graphify

Repository mempunyai knowledge graph di `graphify-out/`. Sebelum menjawab pertanyaan arsitektur, baca `graphify-out/GRAPH_REPORT.md`; bila `graphify-out/wiki/index.md` tersedia, navigasikan wiki lebih dahulu. Bandingkan commit pada report dengan `rtk git rev-parse HEAD` dan perlakukan graph sebagai petunjuk bila working copy lebih baru. Setelah mengubah **kode** (bukan hanya dokumentasi), perbarui graph:

```bash
rtk python3 -c "from graphify.watch import _rebuild_code; from pathlib import Path; _rebuild_code(Path('.'))"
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
