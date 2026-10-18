# Ikon PWA SIGURA

Manifest aktif [public/manifest.json](../../public/manifest.json) menentukan
aset install. [DESIGN root](../../DESIGN.md) menentukan identitas visual;
jangan membuat logo placeholder biru baru untuk mengganti incumbent.

## Aset yang dipakai

PNG purpose any berukuran 72, 96, 128, 144, 152, 192, 384 dan 512 px bernama
icon-UkuranxUkuran.png di public. Purpose maskable memakai
icon-maskable-192x192.png dan icon-maskable-512x512.png. Gunakan aset sumber
SIGURA yang disetujui operator, ekspor pada ukuran tersebut dan jaga safe area
maskable agar tanda tidak terpotong bentuk perangkat.

## Alur perubahan

1. Cocokkan nama/path dengan manifest dan aset public yang aktual.
2. Turunkan ukuran dari sumber resolusi memadai; jaga navy/amber incumbent dan
   transparansi sesuai sumber, bukan contoh emoji atau branding baru.
3. Periksa ikon any/maskable pada perangkat uji dan kedua tema.
4. Periksa manifest, registration/cache worker dan install pada hasil produksi
   HTTPS uji. Development next-pwa dinonaktifkan sehingga bukan bukti install.
5. Perubahan warna manifest mengikuti review visual terpisah; theme_color
   manifest saat ini #FE6D00 berbeda dari token amber CSS. Dokumentasi ini
   mencatat drift tersebut dan tidak mengubah aset/manifest.

## Rujukan

[README root](../../README.md), [DESIGN](../../DESIGN.md),
[HTTPS development](https-setup.md), [development](../development.md).
