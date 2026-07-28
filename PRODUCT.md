# Product

## Register

product

## Users

- **Admin**: membuat kegiatan (project), merancang form JSON Schema berversi, mengelola assignment wilayah, memantau progres pengumpulan.
- **Enumerator**: mengisi form di lapangan lewat PWA offline (outbox Dexie), sering di kondisi sinyal lemah/cahaya terik, di HP.
- **Responden publik**: mengisi form online tanpa login, sesi anonim, sekali jalan.
- **Reviewer**: memeriksa submission (status log, approve/reject) sebelum data dipakai di dashboard/ekspor/peta tematik.

## Product Purpose

Platform pengumpulan data spasial generik untuk instansi statistik (alur `Project -> Form -> FormVersion (immutable) -> Submission`, master wilayah `WilkerstatVersion -> Area` versioned). Mengganti tool survei ad-hoc dengan satu sistem: form dinamis, submission bergeometri PostGIS, offline-first di lapangan, dan visualisasi (dashboard, peta tematik, ekspor). Sukses = data submission akurat, tervalidasi terhadap versi form yang tepat, tanpa kehilangan data saat offline.

## Brand Personality

Formal, tegas, terpercaya. Nada instansi kerja: fungsional dan kredibel, bukan playful atau menjual. Hierarki visual jelas, tanpa dekorasi yang tidak menambah makna. Bahasa antarmuka lugas, langsung ke tugas.

## Anti-references

- **SaaS generik/startup**: gradient text, card grid seragam identik, hero-metric template, eyebrow uppercase di tiap section, glassmorphism dekoratif. Ini instansi kerja, bukan produk yang harus "dijual".
- Portal pemerintah legacy juga bukan target (table-heavy tanpa hierarki, biru pudar generik, tipografi default browser) — formal tidak berarti usang.

## Design Principles

- **Tugas lapangan menang atas estetika**: kontras tinggi, target tap besar, status offline/sinkronisasi selalu terlihat — enumerator kerja di HP, cahaya terik, sinyal lemah.
- **Hierarki lewat struktur, bukan dekorasi**: bedakan section pakai spacing/tipografi/urutan, bukan border warna-warni atau card bersarang.
- **Formal bukan berarti flat**: satu warna aksen dipakai konsisten untuk status (draft/submitted/reviewed/approved), sisanya netral.
- **Immutability terlihat di UI**: FormVersion yang dipakai submission harus jelas ke reviewer, tidak ambigu dengan versi terbaru.
- **Trustworthy over playful**: tanpa animasi/copy yang terkesan menjual; kepercayaan datang dari kejelasan status dan konsistensi.

## Accessibility & Inclusion

WCAG AA minimum. Prioritas kondisi lapangan: kontras tinggi (termasuk di bawah sinar matahari langsung), target tap ≥44px untuk enumerator mobile, indikator offline/sync yang jelas tanpa bergantung warna saja, form tetap dapat diisi di koneksi lemah/terputus.
