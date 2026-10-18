# Produk SIGURA

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Admin membuat kegiatan, form JSON Schema berversi dan assignment wilayah.
Enumerator mengisi di lapangan melalui PWA pada HP, sering dengan sinyal
lemah atau cahaya terik. Responden publik mengisi online tanpa login.
Reviewer memeriksa submission dan status log sebelum data dipakai.
Konsumen eksternal GIS menggunakan API key terdaftar, terpisah dari pengguna web.

## Product Purpose

SIGURA menggabungkan form dinamis, pengumpulan bergeometri dan wilayah berversi,
pengisian offline, review, dashboard, ekspor dan peta tematik untuk instansi
statistik. Keberhasilan berarti submission divalidasi terhadap versi form yang
tepat dan data petugas tetap aman ketika jaringan terputus.

## Positioning

Mekanisme inti adalah Project → Form → FormVersion immutable → Submission,
dengan WilkerstatVersion → Area sebagai konteks wilayah. Perubahan kuesioner
dan semester wilayah tidak mengganti konteks jawaban historis.

## Operating Context

Produk digunakan internal BPS Provinsi Kalimantan Utara. Admin/reviewer memakai
session dan scope kegiatan; ProjectMember bukan role global pengganti.
Enumerator bekerja berdasarkan assignment user × form × area, snapshot form
dan cache area. Outbox hanya memproses owner aktif. Pengisian publik adalah
alur online tersendiri, bukan outbox enumerator anonim.

## Capabilities and Constraints

Form dinamis/rjsf, validasi JSON Schema, geometri PostGIS, attachment ber-geotag,
audit StatusLog, review queue, ekspor CSV/GeoJSON, peta submission/tematik dan
registry impor Wilkerstat. FormVersion published dan pin submission tidak
boleh diubah. Batch impor historis mempertahankan audit; reimport supersede.
Deployment memerlukan wilayah ACTIVE dengan Area nyata. Tombstone V1 410 tetap
dipensiunkan. Offline legacy tanpa identitas diblokir dan bisa diekspor.

## Brand Commitments

Nama SIGURA, suara formal, tegas dan terpercaya. Bahasa antarmuka lugas,
fungsional, langsung ke tugas petugas statistik. Identitas incumbent navy/amber
dan karakter meja kerja prosedural direkam di [DESIGN](DESIGN.md); konteks
produk ini tidak mengganti arah visual.

## Evidence on Hand

[README](README.md) mencatat fitur, [schema](prisma/schema.prisma) memuat model,
source dan tests memuat kontrak versi/offline/GIS. Aset ikon ada di public dan
layout menggunakan nama SIGURA. Angka adopsi, SLA, testimoni, pricing dan URL
produksi terverifikasi belum dipelihara — diisi operator; jangan mengarangnya.

## Product Principles

- Tugas lapangan dan keamanan data mendahului dekorasi.
- Status offline/sync dan versi form harus jelas bagi petugas/reviewer.
- Versi historis tetap dapat dibaca; metadata otoritatif berasal dari server.
- Auth, assignment dan mode publik/enumerator tetap boundary berbeda.
- Kepercayaan datang dari prosedur, validasi dan audit yang konsisten.

## Accessibility & Inclusion

Target WCAG AA minimum, kontras untuk kondisi lapangan, target tap ≥44px
untuk enumerator mobile, dan status tanpa bergantung warna saja. Ini target
produk, bukan klaim audit aksesibilitas seluruh komponen lulus; primitive
tombol/input default 36px membutuhkan penyesuaian konteks lapangan.
