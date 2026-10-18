# Nginx SIGURA

Konfigurasi SSL/reverse proxy opsional untuk deployment SIGURA. Service nginx
di docker-compose.yml masih dikomentari; stack default tidak menyalakan Nginx.
Root [operations](../docs/operations.md) tetap runbook utama.

## Setup

Operator menentukan domain publik dan metode terminasi TLS. Untuk Nginx,
siapkan fullchain sertifikat sebagai nginx/ssl/cert.pem dan private key sebagai
nginx/ssl/key.pem; key tidak boleh ditrack atau dibagikan. Sertifikat localhost
mkcert di certs adalah untuk development, bukan pengganti sertifikat produksi.

Edit server_name pada nginx/nginx.conf agar cocok dengan domain. Setelah
review konflik port 80/443, aktifkan blok nginx yang sudah tersedia di Compose;
mount nginx.conf dan direktori ssl read-only, upstream adalah app:3000.
Pengaturan Cloudflare Tunnel atau CA penerbit/renewal belum dipelihara — diisi operator.

## Perintah

Sesudah service opsional diaktifkan:
```bash
docker compose up -d nginx
docker compose exec nginx nginx -t
docker compose logs --tail=50 nginx
docker compose restart nginx
```

Uji konfigurasi dan sertifikat sebelum restart. Untuk pemeriksaan sertifikat
domain yang ditetapkan operator, gunakan openssl s_client -connect domain:443.
Jangan memakai domain contoh sebagai alamat deployment atau menyalakan cron
renewal yang tidak terkait dengan penerbit sertifikat aktual.

## Rujukan

[README root](../README.md), [operations](../docs/operations.md),
[Compose](../docker-compose.yml), [konfigurasi Nginx](nginx.conf),
[HTTPS development](../docs/setup/https-setup.md).
