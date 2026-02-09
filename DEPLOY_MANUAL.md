# Panduan Deploy Manual SIGURA (Tanpa Docker)

Deploy langsung di server menggunakan Bun + PostgreSQL + Nginx.

---

## Prerequisites

### Software yang Dibutuhkan

| Software | Versi Minimum | Cek Versi |
|---|---|---|
| **Bun** | 1.0+ | `bun --version` |
| **Node.js** | 20+ (untuk build) | `node --version` |
| **PostgreSQL** | 14+ | `psql --version` |
| **Nginx** | 1.18+ | `nginx -v` |
| **Git** | 2.0+ | `git --version` |

### Instalasi (Ubuntu/Debian)

```bash
# 1. Bun
curl -fsSL https://bun.sh/install | bash
source ~/.bashrc

# 2. Node.js (via NodeSource)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# 3. PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# 4. Nginx
sudo apt install -y nginx

# 5. Git
sudo apt install -y git
```

---

## Langkah 1: Setup PostgreSQL

### 1.1 Buat Database dan User

```bash
sudo -u postgres psql
```

```sql
-- Buat user
CREATE USER sigura WITH PASSWORD 'ganti_password_kuat_disini';

-- Buat database
CREATE DATABASE sigura_production OWNER sigura;

-- Berikan privileges
GRANT ALL PRIVILEGES ON DATABASE sigura_production TO sigura;

-- Keluar
\q
```

### 1.2 Konfigurasi Akses (opsional)

Jika PostgreSQL perlu diakses dari IP selain localhost, edit:

```bash
sudo nano /etc/postgresql/14/main/pg_hba.conf
```

Tambahkan:
```
host  sigura_production  sigura  127.0.0.1/32  md5
```

Restart PostgreSQL:
```bash
sudo systemctl restart postgresql
```

### 1.3 Verifikasi Koneksi

```bash
psql -h localhost -U sigura -d sigura_production -c "SELECT 1;"
```

---

## Langkah 2: Setup Aplikasi

### 2.1 Clone Repository

```bash
# Buat direktori aplikasi
sudo mkdir -p /var/www/sigura
sudo chown $USER:$USER /var/www/sigura

# Clone repo
git clone https://github.com/YOUR_REPO/sigura.git /var/www/sigura
cd /var/www/sigura
```

### 2.2 Buat File Environment

```bash
cp .env.production.example .env
nano .env
```

Isi dengan konfigurasi yang sesuai:

```env
# Database - sesuaikan password
DATABASE_URL="postgresql://sigura:ganti_password_kuat_disini@localhost:5432/sigura_production"

# NextAuth - sesuaikan domain
NEXTAUTH_URL="https://sigura.domain-anda.com"
NEXTAUTH_SECRET="generate_secret_random_minimal_32_karakter"

# App Configuration
DEMO_MODE="false"
NODE_ENV="production"
```

Untuk generate `NEXTAUTH_SECRET`:
```bash
openssl rand -base64 32
```

### 2.3 Install Dependencies

```bash
bun install
```

### 2.4 Setup Database Schema

```bash
# Generate Prisma client
bunx prisma generate

# Push schema ke database
bunx prisma db push

# Verifikasi
bun run test:db
```

### 2.5 Seed Data Awal

```bash
# Buat user admin
bun run create:admin

# Seed user BPS (jika diperlukan)
bun run seed:bps-users

# Import SLS boundaries (3.155 polygon)
bun run import:sls
```

### 2.6 Build Aplikasi

```bash
# Build menggunakan Bun (utama)
bun run build

# Jika gagal, gunakan Node.js sebagai fallback
bun run build:node
```

Build akan menghasilkan folder `.next/` dengan output `standalone`.

---

## Langkah 3: Setup Process Manager (systemd)

Buat service file agar aplikasi berjalan otomatis dan restart jika crash.

### 3.1 Buat Service File

```bash
sudo nano /etc/systemd/system/sigura.service
```

Isi dengan:

```ini
[Unit]
Description=SIGURA - Sistem Geotagging Usaha
After=network.target postgresql.service
Requires=postgresql.service

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/var/www/sigura
Environment=NODE_ENV=production
Environment=PORT=3000
EnvironmentFile=/var/www/sigura/.env
ExecStart=/usr/local/bin/bun run start
Restart=on-failure
RestartSec=5
StandardOutput=journal
StandardError=journal

# Security hardening
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/var/www/sigura
ProtectHome=true

[Install]
WantedBy=multi-user.target
```

> **Catatan:** Sesuaikan path `ExecStart` ke lokasi Bun. Cek dengan `which bun`.

### 3.2 Set Permissions

```bash
# Berikan ownership ke www-data
sudo chown -R www-data:www-data /var/www/sigura

# Pastikan .env hanya bisa dibaca oleh owner
sudo chmod 600 /var/www/sigura/.env
```

### 3.3 Aktifkan dan Jalankan Service

```bash
# Reload systemd
sudo systemctl daemon-reload

# Aktifkan auto-start saat boot
sudo systemctl enable sigura

# Jalankan
sudo systemctl start sigura

# Cek status
sudo systemctl status sigura
```

### 3.4 Perintah Pengelolaan Service

```bash
sudo systemctl start sigura      # Jalankan
sudo systemctl stop sigura       # Hentikan
sudo systemctl restart sigura    # Restart
sudo systemctl status sigura     # Cek status
journalctl -u sigura -f          # Lihat logs (live)
journalctl -u sigura --since "10 min ago"  # Logs 10 menit terakhir
```

---

## Langkah 4: Setup Nginx (Reverse Proxy + SSL)

### 4.1 Buat Konfigurasi Nginx

```bash
sudo nano /etc/nginx/sites-available/sigura
```

Isi dengan:

```nginx
server {
    listen 80;
    server_name sigura.domain-anda.com;

    # Redirect HTTP ke HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name sigura.domain-anda.com;

    # SSL Certificate (dari Certbot/Let's Encrypt)
    ssl_certificate     /etc/letsencrypt/live/sigura.domain-anda.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/sigura.domain-anda.com/privkey.pem;

    # SSL Settings
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers on;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256;

    # Security Headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Upload limit (untuk foto)
    client_max_body_size 10M;

    # Proxy ke Next.js
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 60s;
        proxy_send_timeout 60s;
    }

    # Cache static assets
    location /_next/static/ {
        proxy_pass http://127.0.0.1:3000;
        expires 365d;
        add_header Cache-Control "public, immutable";
    }

    # Cache images
    location ~* \.(jpg|jpeg|png|gif|ico|svg|webp|avif)$ {
        proxy_pass http://127.0.0.1:3000;
        expires 30d;
        add_header Cache-Control "public";
    }

    # Service Worker - no cache
    location /sw.js {
        proxy_pass http://127.0.0.1:3000;
        add_header Cache-Control "no-cache, no-store, must-revalidate";
        expires 0;
    }

    # PWA Manifest - short cache
    location /manifest.json {
        proxy_pass http://127.0.0.1:3000;
        add_header Cache-Control "no-cache";
        expires 1h;
    }
}
```

### 4.2 Aktifkan Site

```bash
# Buat symlink
sudo ln -s /etc/nginx/sites-available/sigura /etc/nginx/sites-enabled/

# Hapus default site (opsional)
sudo rm -f /etc/nginx/sites-enabled/default

# Test konfigurasi
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx
```

### 4.3 Setup SSL dengan Let's Encrypt

```bash
# Install Certbot
sudo apt install -y certbot python3-certbot-nginx

# Generate certificate
sudo certbot --nginx -d sigura.domain-anda.com

# Verifikasi auto-renewal
sudo certbot renew --dry-run
```

---

## Langkah 5: Verifikasi Deployment

### 5.1 Cek Semua Service

```bash
# PostgreSQL
sudo systemctl status postgresql

# Aplikasi
sudo systemctl status sigura

# Nginx
sudo systemctl status nginx
```

### 5.2 Test Endpoints

```bash
# Health check
curl -s http://localhost:3000/api/auth/providers | head -c 100

# Via domain (setelah DNS & SSL ready)
curl -s https://sigura.domain-anda.com/login
```

### 5.3 Test Login

1. Buka `https://sigura.domain-anda.com/login`
2. Login dengan kredensial admin:
   - Email: `admin@sigura.local`
   - Password: `admin123`
3. Pastikan halaman map tampil
4. Test buat business baru

---

## Update / Redeploy

Untuk deploy perubahan baru:

```bash
cd /var/www/sigura

# 1. Backup database
pg_dump -h localhost -U sigura sigura_production > ~/backups/sigura_$(date +%Y%m%d_%H%M%S).sql

# 2. Pull kode terbaru
sudo -u www-data git pull origin main

# 3. Install dependencies baru (jika ada)
sudo -u www-data bun install

# 4. Update schema (jika ada perubahan)
sudo -u www-data bunx prisma generate
sudo -u www-data bunx prisma db push

# 5. Build ulang
sudo -u www-data bun run build

# 6. Restart aplikasi
sudo systemctl restart sigura

# 7. Verifikasi
sudo systemctl status sigura
journalctl -u sigura --since "1 min ago" --no-pager
curl -s http://localhost:3000/api/auth/providers | head -c 100
```

---

## Rollback

Jika deployment gagal:

```bash
# 1. Hentikan aplikasi
sudo systemctl stop sigura

# 2. Rollback kode
cd /var/www/sigura
sudo -u www-data git log --oneline -5    # Lihat commit terakhir
sudo -u www-data git checkout <commit-hash-sebelumnya>

# 3. Restore database (jika schema berubah)
psql -h localhost -U sigura -d sigura_production < ~/backups/sigura_YYYYMMDD_HHMMSS.sql

# 4. Rebuild dan restart
sudo -u www-data bun install
sudo -u www-data bun run build
sudo systemctl start sigura
```

---

## Troubleshooting

### Aplikasi tidak start

```bash
# Cek logs
journalctl -u sigura -n 50 --no-pager

# Cek port sudah dipakai?
ss -tlnp | grep 3000

# Test manual (sebagai www-data)
sudo -u www-data bash -c 'cd /var/www/sigura && bun run start'
```

### Database connection error

```bash
# Test koneksi
psql -h localhost -U sigura -d sigura_production -c "SELECT 1;"

# Cek PostgreSQL status
sudo systemctl status postgresql

# Cek .env DATABASE_URL benar
grep DATABASE_URL /var/www/sigura/.env
```

### Nginx 502 Bad Gateway

```bash
# Pastikan aplikasi berjalan
sudo systemctl status sigura

# Cek Nginx error log
sudo tail -20 /var/log/nginx/error.log

# Cek Nginx config valid
sudo nginx -t
```

### Permission error

```bash
# Fix ownership
sudo chown -R www-data:www-data /var/www/sigura

# Fix .next build directory
sudo chmod -R 755 /var/www/sigura/.next
```

### Memory tidak cukup saat build

```bash
# Gunakan Node.js build (lebih hemat memory)
sudo -u www-data bun run build:node

# Atau tambahkan swap
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

---

## Monitoring

### Logs

```bash
# Application logs (live)
journalctl -u sigura -f

# Nginx access log
sudo tail -f /var/log/nginx/access.log

# Nginx error log
sudo tail -f /var/log/nginx/error.log

# PostgreSQL log
sudo tail -f /var/log/postgresql/postgresql-14-main.log
```

### Resource Usage

```bash
# Memory & CPU
htop

# Disk usage
df -h

# Database size
psql -h localhost -U sigura -d sigura_production -c "SELECT pg_size_pretty(pg_database_size('sigura_production'));"
```

---

## Checklist Post-Deployment

- [ ] PostgreSQL berjalan dan bisa diakses
- [ ] Schema database ter-push (`prisma db push`)
- [ ] User admin sudah dibuat
- [ ] Data SLS sudah di-import (jika diperlukan)
- [ ] Aplikasi berjalan di port 3000
- [ ] systemd service aktif dan enabled
- [ ] Nginx reverse proxy berfungsi
- [ ] SSL certificate terpasang
- [ ] NEXTAUTH_URL sesuai domain
- [ ] Login/logout berfungsi
- [ ] Buat business baru berfungsi
- [ ] Foto bisa di-upload
- [ ] Backup database terjadwal
