# Dokumentasi SIGURA

Indeks seluruh dokumentasi mendalam. `AGENTS.md` di root merujuk ke sini, bukan
ke masing-masing file. Dokumen baru wajib terdaftar di halaman ini.

## Operasional

- [CI_CD_SETUP.md](CI_CD_SETUP.md) — konfigurasi runner dan workflow deployment.
- [deployment/V1_RETIREMENT.md](deployment/V1_RETIREMENT.md) — audit, backup gate, drop, dan rollback objek database lama.
- [setup/HTTPS_SETUP.md](setup/HTTPS_SETUP.md) — akses PWA, kamera, dan lokasi dari perangkat uji.
- [setup/PWA_ICONS_GUIDE.md](setup/PWA_ICONS_GUIDE.md) — ukuran dan persyaratan ikon manifest.

## Arsitektur

- [superpowers/specs/](superpowers/specs/) — spec desain: import master Wilkerstat,
  implementasi import atomik, dan registry Wilkerstat versioned.
- [Desain konsolidasi full Next.js](superpowers/specs/2026-09-06-full-next-architecture-design.md)
  — target arsitektur, trust boundary, strategi strangler, dan gerbang retirement NestJS.
- [Rencana migrasi full Next.js](superpowers/plans/2026-09-06-full-next-migration.md)
  — urutan implementasi lengkap dari baseline hingga cutover dan hardening.

Keputusan domain, fase, invariant, dan risiko arsitektur V2 sekarang ada di
`../AGENTS.md`. Panduan Business/SLSBoundary, dual IndexedDB, dan migration
tooling V1 telah dihapus karena tidak lagi mencerminkan runtime.
