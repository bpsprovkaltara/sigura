# CI/CD Setup Guide: Auto Deploy dari Mac ke WSL2

Panduan ini menjelaskan cara setup CI/CD menggunakan GitHub Actions Self-Hosted Runner agar setiap push dari Mac otomatis terdeploy di WSL2.

## Arsitektur

```
┌─────────────┐     git push      ┌─────────────┐     trigger      ┌─────────────┐
│   Mac       │ ─────────────────▶│   GitHub    │ ─────────────────▶│   WSL2      │
│  (Dev)      │                   │  (Actions)  │                   │  (Runner)   │
└─────────────┘                   └─────────────┘                   └─────────────┘
                                                                           │
                                                                           ▼
                                                                    ┌─────────────┐
                                                                    │   Docker    │
                                                                    │  Compose    │
                                                                    └─────────────┘
                                                                           │
                                                                           ▼
                                                                    ┌─────────────┐
                                                                    │  Cloudflare │
                                                                    │   Tunnel    │
                                                                    └─────────────┘
```

## Prerequisites

### Di WSL2 (Windows)

1. **Docker & Docker Compose** terinstall
2. **Git** terinstall
3. **curl** terinstall
4. **Cloudflare Tunnel** sudah dikonfigurasi (opsional, untuk akses public)

### Di GitHub

1. Repository sudah ada
2. Akses ke Settings repository

---

## Step 1: Setup GitHub Secrets

Buka repository di GitHub, lalu:

1. Pergi ke **Settings** → **Secrets and variables** → **Actions**
2. Klik **New repository secret**
3. Tambahkan secrets berikut:

| Secret Name | Value | Contoh |
|------------|-------|--------|
| `NEXTAUTH_URL` | URL aplikasi Anda | `https://sigura.backstack.my.id` |
| `NEXTAUTH_SECRET` | Random string untuk NextAuth | `your-super-secret-key-here` |

### Generate NEXTAUTH_SECRET

```bash
openssl rand -base64 32
```

---

## Step 2: Setup Self-Hosted Runner di WSL2

### Opsi A: Menggunakan Script Otomatis

1. Copy project ke WSL2 (jika belum):
   ```bash
   git clone https://github.com/YOUR_USERNAME/pustaka.git
   cd pustaka
   ```

2. Dapatkan Runner Token:
   - Buka GitHub repo → **Settings** → **Actions** → **Runners**
   - Klik **New self-hosted runner**
   - Pilih **Linux** → **x64**
   - Copy token dari perintah `./config.sh`

3. Jalankan script setup:
   ```bash
   ./scripts/setup-runner.sh https://github.com/YOUR_USERNAME/pustaka YOUR_TOKEN
   ```

### Opsi B: Setup Manual

```bash
# 1. Buat folder runner
mkdir ~/actions-runner && cd ~/actions-runner

# 2. Download runner
curl -o actions-runner-linux-x64-2.311.0.tar.gz -L \
  https://github.com/actions/runner/releases/download/v2.311.0/actions-runner-linux-x64-2.311.0.tar.gz

# 3. Extract
tar xzf ./actions-runner-linux-x64-2.311.0.tar.gz

# 4. Install dependencies
sudo ./bin/installdependencies.sh

# 5. Configure (ganti URL dan TOKEN)
./config.sh --url https://github.com/YOUR_USERNAME/pustaka --token YOUR_TOKEN

# 6. Install sebagai service
sudo ./svc.sh install
sudo ./svc.sh start
```

---

## Step 3: Verifikasi Runner

1. Buka GitHub repo → **Settings** → **Actions** → **Runners**
2. Pastikan runner `wsl2-runner` muncul dengan status **Idle** (hijau)

```bash
# Cek status runner di WSL2
sudo ~/actions-runner/svc.sh status
```

---

## Step 4: Test Deployment

### Dari Mac:

```bash
# Buat perubahan kecil
echo "# Test CI/CD $(date)" >> README.md

# Commit dan push
git add .
git commit -m "test: CI/CD deployment"
git push origin main
```

### Monitor di GitHub:

1. Buka tab **Actions** di repository
2. Lihat workflow "Deploy to WSL2" berjalan
3. Klik untuk melihat logs

### Monitor di WSL2:

```bash
# Lihat runner logs
tail -f ~/actions-runner/_diag/*.log

# Lihat Docker logs
docker compose logs -f app
```

---

## Workflow Explained

File `.github/workflows/deploy.yml` melakukan:

1. **Checkout code** - Mengambil kode terbaru
2. **Create .env** - Membuat file environment dari secrets
3. **Build & Start** - Build Docker image dan start containers
4. **Database migrations** - Push schema Prisma
5. **Verify Wilkerstat** - Pastikan versi ACTIVE memiliki data `Area`
6. **Create admin** - Buat user admin jika belum ada
7. **Verify** - Cek aplikasi berjalan dengan benar
8. **Cleanup** - Hapus Docker images yang tidak terpakai

---

## Troubleshooting

### Runner Offline

```bash
# Restart runner
sudo ~/actions-runner/svc.sh stop
sudo ~/actions-runner/svc.sh start

# Cek logs
cat ~/actions-runner/_diag/Runner_*.log | tail -50
```

### Docker Permission Denied

```bash
# Tambahkan user ke group docker
sudo usermod -aG docker $USER

# Restart WSL
wsl --shutdown
# Buka WSL lagi
```

### Build Failed

```bash
# Manual rebuild
cd /path/to/pustaka
docker compose down
docker compose build --no-cache
docker compose up -d
docker compose logs -f
```

### Database Error

```bash
# Recreate services (destructive database reset is not a recovery procedure)
docker compose down -v
docker compose up -d
docker compose exec app npx prisma db execute --schema=prisma/schema.prisma --file=prisma/migrations/20260719000000_submission_idempotency_v1_retirement/migration.sql
docker compose exec app npm run create:admin
```

Master wilayah tidak diimpor otomatis oleh deployment. Muat `WilkerstatVersion` dan `Area` melalui workflow GIS yang disetujui sebelum deploy. Retirement database V1 juga wajib manual; lihat `deployment/V1_RETIREMENT.md`.

---

## Useful Commands

### Runner Management

```bash
# Status
sudo ~/actions-runner/svc.sh status

# Stop
sudo ~/actions-runner/svc.sh stop

# Start
sudo ~/actions-runner/svc.sh start

# Uninstall
sudo ~/actions-runner/svc.sh uninstall
```

### Manual Trigger Workflow

Bisa trigger workflow manual dari:
- GitHub → Actions → "Deploy to WSL2" → **Run workflow**

Atau via GitHub CLI:
```bash
gh workflow run deploy.yml
```

---

## Security Notes

1. **Jangan commit secrets** - Selalu gunakan GitHub Secrets
2. **Runner hanya untuk repo ini** - Jangan share runner dengan repo lain
3. **Update runner** secara berkala untuk security patches
4. **Firewall** - Pastikan hanya port yang diperlukan yang terbuka

---

## File Structure

```
pustaka/
├── .github/
│   └── workflows/
│       └── deploy.yml          # GitHub Actions workflow
├── scripts/
│   ├── setup-runner.sh         # Script setup runner
│   └── run-studio.sh           # Script Prisma Studio
├── docker-compose.yml          # Docker configuration
├── Dockerfile                  # Docker build instructions
└── Makefile                    # Utility commands
```
