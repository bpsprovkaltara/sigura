# CLAUDE.md

Panduan ringkas untuk agent yang bekerja pada SIGURA. Instruksi repository di `AGENTS.md` tetap menjadi otoritas utama bila tersedia.

## Sistem

SIGURA adalah platform pengumpulan data spasial generik, bukan aplikasi CRUD usaha. Alur inti adalah `Project -> Form -> FormVersion (immutable) -> Submission`, dengan `Attachment`, `StatusLog`, `Assignment`, dan master wilayah versioned `WilkerstatVersion -> Area`.

- Next.js 16/React 19 untuk aplikasi utama.
- Bun sebagai package manager/runtime; Prisma + PostgreSQL/PostGIS untuk persistence.
- rjsf/shadcn untuk rendering form JSON Schema.
- Dexie hanya untuk outbox/snapshot lapangan V2.
- MapLibre untuk peta; raw PostGIS query dipusatkan di modul spatial.
- `services/gis/` adalah service NestJS terpisah untuk API wilkerstat/tematik.

## Perintah

```bash
bun run dev
bun test
bun run lint
bunx tsc --noEmit
bun run build
bun run db:push
bun run setup:postgis
ADMIN_EMAIL=... ADMIN_PASSWORD=... bun run create:admin
```

## Invariant implementasi

- Selalu validasi input pada system boundary; jangan percaya payload eksternal.
- Validasi jawaban menggunakan `FormVersion` yang dipin saat form diisi, bukan versi terbaru.
- Pertahankan immutability FormVersion dan simpan metadata server di luar input jawaban klien.
- Satu outbox V2 harus terisolasi per user dan replay submission harus idempoten.
- Gunakan `Area` pada `WilkerstatVersion` yang tepat untuk lookup dan jawaban cascade.
- Jangan menghidupkan kembali runtime, API, IndexedDB, atau fallback spasial V1.
- Jangan hardcode secret. Log server boleh rinci, tetapi response pengguna tidak boleh membocorkan detail sensitif.

## Deployment

Workflow deployment memverifikasi master Wilkerstat aktif dan tidak mengimpor SLS lama. Retirement V1 bukan langkah deploy otomatis. Auditnya read-only:

```bash
bun scripts/retire-v1.ts
```

Apply hanya dilakukan manual dalam maintenance window setelah backup tervalidasi dan semua guard lulus. Lihat `docs/deployment/V1_RETIREMENT.md`.

## Referensi

- `plans/ARSITEKTUR_SIGURA_V2.md` — keputusan arsitektur dan fase.
- `docs/CI_CD_SETUP.md` — runner dan workflow deployment.
- `docs/deployment/V1_RETIREMENT.md` — runbook cutover V1.
