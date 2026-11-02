# HTTPS Lokal untuk Development SIGURA

Secure context diperlukan untuk kamera/lokasi pada perangkat lapangan yang
mengakses web melalui jaringan lokal. [Development](../development.md) adalah
setup utama; sertifikat dan CA lokal bukan konfigurasi produksi.

## Sertifikat lokal

Siapkan mkcert pada mesin development dan CA lokal, pilih IP LAN mesin yang
benar. Script package dev:https membaca nama file tetap berikut; sesuaikan IP
pada argumen mkcert tanpa mengubah nama file:
```bash
mkcert -install
mkcert -cert-file certs/localhost+3.pem -key-file certs/localhost+3-key.pem localhost 127.0.0.1 ::1
```

Untuk akses HP lewat LAN, ulangi command dengan IP mesin sebagai argumen tambahan
(misalnya 192.168.1.84 hanya bila itu IP mesin aktual). Jangan menganggap IP atau
tanggal masa berlaku dari sesi lama masih benar. Periksa subject/SAN/expiry:
```bash
openssl x509 -in certs/localhost+3.pem -noout -dates -ext subjectAltName
mkcert -CAROOT
```

Berkas CA rootCA.pem dari lokasi mkcert dapat dipindahkan ke perangkat uji,
lalu dipasang sebagai CA certificate lewat pengaturan keamanan Android.
Nama menu berbeda menurut versi/perangkat. **Jangan membagikan rootCA-key.pem**
atau private key server. Ini trust lokal untuk perangkat uji, bukan CA publik.

## Jalankan dan akses

```bash
bun run dev:https
```

Next berjalan HTTP :3000; local-ssl-proxy HTTPS :3001 dengan hostname 0.0.0.0.
Gunakan https://localhost:3001 atau https://IP_LAN_MESIN:3001 pada WiFi yang sama,
set NEXTAUTH_URL sesuai origin uji agar callback/session cocok.

## Batas PWA dan pengujian

[next.config.ts](../../next.config.ts) menonaktifkan next-pwa saat
NODE_ENV=development. HTTPS development mengaktifkan secure context kamera/GPS,
tetapi tidak membuktikan service worker produksi atau install PWA bekerja.
Smoke PWA harus memakai hasil build produksi yang sesuai pada environment uji
dengan HTTPS, manifest/ikon dan registration service worker terverifikasi.

Uji izin kamera/GPS, tap/kontras lapangan, identitas owner outbox, status offline,
pengisian offline→online dan cold relaunch snapshot yang dipin. Jangan menguji
foto usaha/IndexedDB V1 atau mengklaim push notification yang belum ada.

## Troubleshooting

- Sertifikat tidak dipercaya: cocokkan CA perangkat dengan CA yang menerbitkan
  sertifikat; cek SAN IP/domain dan masa berlaku.
- Kamera/GPS gagal: pastikan HTTPS :3001, izin browser/perangkat dan secure context.
- Connection refused/timeout: cek proses Next/proxy, IP/WiFi dan izinkan koneksi
  Node di firewall sesuai kebutuhan; jangan menonaktifkan seluruh firewall.
- IP berubah: terbitkan ulang sertifikat dengan SAN IP baru, nama file tetap.
- Install PWA tidak muncul: pastikan bukan mode dev yang menonaktifkan worker,
  lalu periksa manifest, aset ikon dan service worker pada environment uji.

## Rujukan

[README root](../../README.md), [development](../development.md),
[ikon PWA](pwa-icons-guide.md), [operations produksi](../operations.md).
