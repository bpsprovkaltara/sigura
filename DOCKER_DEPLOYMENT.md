# SIGURA Docker Deployment Guide

Panduan lengkap untuk deploy SIGURA menggunakan Docker.

---

## 📋 Prerequisites

Pastikan sudah terinstall:

- Docker Engine 20.10+
- Docker Compose 2.0+
- Make (opsional, untuk shortcut commands)

```bash
# Check Docker installation
docker --version
docker-compose --version
```

---

## 🚀 Quick Start

### 1. Clone & Setup

```bash
# Clone repository
git clone <repository-url>
cd pustaka

# Copy environment file
cp .env.production.example .env.production
```

### 2. Configure Environment

Edit `.env.production`:

```env
# Database
DATABASE_URL="postgresql://sigura:sigura_password_2026@db:5432/sigura_production"

# NextAuth (WAJIB DIUBAH!)
NEXTAUTH_URL="https://your-domain.com"
NEXTAUTH_SECRET="generate-random-secret-here"

# App
DEMO_MODE="false"
NODE_ENV="production"
```

**Generate NEXTAUTH_SECRET:**
```bash
openssl rand -base64 32
```

### 3. Build & Deploy

```bash
# Using Make (recommended)
make build
make up

# Or using docker-compose directly
docker-compose build
docker-compose up -d
```

### 4. Initialize Database

```bash
# Import SLS boundaries (3,155 records)
make import-sls

# Create admin user
make create-admin
# Email: admin@sigura.local
# Password: admin123
```

### 5. Access Application

```
App:      http://localhost:3000
Database: localhost:5432
```

---

## 📦 Docker Architecture

```
┌─────────────────────────────────────┐
│         SIGURA Stack                │
├─────────────────────────────────────┤
│                                     │
│  ┌──────────────┐                   │
│  │  sigura-app  │  :3000            │
│  │  (Next.js)   │                   │
│  └──────┬───────┘                   │
│         │                           │
│         ▼                           │
│  ┌──────────────┐                   │
│  │  sigura-db   │  :5432            │
│  │ (PostgreSQL) │                   │
│  └──────────────┘                   │
│                                     │
└─────────────────────────────────────┘

Volumes:
  - postgres_data (persistent database)

Networks:
  - sigura-network (internal)
```

---

## 🛠️ Available Commands

### Using Makefile

```bash
# Build & Run
make build         # Build Docker images
make up            # Start all services
make down          # Stop all services
make restart       # Restart services
make dev-restart   # Rebuild & restart

# Logs
make logs          # View app logs
make logs-db       # View database logs

# Shell Access
make shell         # Open shell in app container
make db-shell      # Open PostgreSQL shell

# Database
make import-sls    # Import SLS boundaries
make create-admin  # Create admin user
make db-push       # Push Prisma schema
make db-studio     # Open Prisma Studio
make backup-db     # Backup database
make restore-db    # Restore database

# Maintenance
make status        # Check service status
make clean         # Remove all containers & volumes
```

### Using docker-compose

```bash
# Start services
docker-compose up -d

# Stop services
docker-compose down

# View logs
docker-compose logs -f app

# Execute commands in container
docker-compose exec app npm run import:sls
docker-compose exec app npm run create:admin

# Database shell
docker-compose exec db psql -U sigura -d sigura_production
```

---

## 🗄️ Database Management

### Backup Database

```bash
# Automatic backup with timestamp
make backup-db

# Manual backup
docker-compose exec -T db pg_dump -U sigura sigura_production > backup.sql
```

### Restore Database

```bash
# Interactive restore
make restore-db

# Manual restore
docker-compose exec -T db psql -U sigura sigura_production < backup.sql
```

### Access Database

```bash
# PostgreSQL shell
make db-shell

# Inside the shell
\dt                    # List tables
\d+ "Business"         # Describe Business table
SELECT COUNT(*) FROM "Business";
SELECT COUNT(*) FROM "SLSBoundary";
```

---

## 🔧 Configuration

### Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@host:5432/db` |
| `NEXTAUTH_URL` | Public URL of the application | `https://sigura.example.com` |
| `NEXTAUTH_SECRET` | Secret for JWT signing | `random-32-char-string` |
| `DEMO_MODE` | Enable demo mode | `false` |
| `NODE_ENV` | Node environment | `production` |

### Database Configuration

Edit `docker-compose.yml` to change database settings:

```yaml
db:
  environment:
    POSTGRES_USER: sigura
    POSTGRES_PASSWORD: change_this_password
    POSTGRES_DB: sigura_production
```

**IMPORTANT:** Jika mengubah password, update juga `DATABASE_URL` di `.env.production`

---

## 🌐 Production Deployment

### 1. Setup Domain & SSL

#### Option A: Using Nginx Reverse Proxy

Create `nginx/nginx.conf`:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate /etc/nginx/ssl/cert.pem;
    ssl_certificate_key /etc/nginx/ssl/key.pem;

    location / {
        proxy_pass http://app:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Uncomment Nginx service in `docker-compose.yml`.

#### Option B: Using Caddy (easier SSL)

Create `Caddyfile`:

```
your-domain.com {
    reverse_proxy app:3000
}
```

### 2. Update Environment

```env
NEXTAUTH_URL="https://your-domain.com"
```

### 3. Deploy

```bash
# Build for production
docker-compose build

# Start services
docker-compose up -d

# Import data
make import-sls
make create-admin

# Check logs
make logs
```

---

## 📊 Monitoring & Logs

### View Logs

```bash
# All logs
docker-compose logs -f

# App only
docker-compose logs -f app

# Database only
docker-compose logs -f db

# Last 100 lines
docker-compose logs --tail=100 app
```

### Check Container Status

```bash
# Using Make
make status

# Using docker-compose
docker-compose ps

# Detailed info
docker stats sigura-app sigura-db
```

### Health Checks

```bash
# Check database health
docker-compose exec db pg_isready -U sigura

# Check app health
curl http://localhost:3000/api/auth/session
```

---

## 🔄 Updates & Maintenance

### Update Application

```bash
# Pull latest code
git pull origin main

# Rebuild and restart
make dev-restart

# Or manually
docker-compose down
docker-compose build
docker-compose up -d
```

### Update Database Schema

```bash
# After changing prisma/schema.prisma
make db-push

# Or
docker-compose exec app npx prisma db push
```

### Clear Cache & Rebuild

```bash
# Remove all containers and volumes
make clean

# Rebuild from scratch
make build
make up
```

---

## 🐛 Troubleshooting

### Container won't start

```bash
# Check logs
docker-compose logs app

# Check if port is already in use
lsof -i :3000

# Remove old containers
docker-compose down
docker-compose up -d
```

### Database connection error

```bash
# Check if database is ready
docker-compose exec db pg_isready -U sigura

# Check database logs
docker-compose logs db

# Restart database
docker-compose restart db
```

### Prisma errors

```bash
# Regenerate Prisma client
docker-compose exec app npx prisma generate

# Push schema again
docker-compose exec app npx prisma db push
```

### "Cannot find module" errors

```bash
# Rebuild image
docker-compose build --no-cache
docker-compose up -d
```

### Out of disk space

```bash
# Remove unused Docker resources
docker system prune -a

# Remove unused volumes
docker volume prune
```

---

## 📈 Performance Optimization

### Database Tuning

Edit `docker-compose.yml` to add PostgreSQL settings:

```yaml
db:
  command:
    - "postgres"
    - "-c"
    - "max_connections=200"
    - "-c"
    - "shared_buffers=256MB"
    - "-c"
    - "effective_cache_size=1GB"
```

### App Scaling

Run multiple app instances:

```yaml
app:
  deploy:
    replicas: 3
```

Then use Nginx/Caddy for load balancing.

---

## 🔐 Security Best Practices

1. **Change default passwords:**
   - Database password di `docker-compose.yml`
   - Admin user password setelah login pertama

2. **Use strong secrets:**
   ```bash
   # Generate strong NEXTAUTH_SECRET
   openssl rand -base64 32
   ```

3. **Enable firewall:**
   ```bash
   # Only allow specific ports
   ufw allow 80/tcp
   ufw allow 443/tcp
   ufw deny 5432/tcp  # Block external database access
   ```

4. **Regular backups:**
   ```bash
   # Setup cron job for daily backups
   0 2 * * * cd /path/to/pustaka && make backup-db
   ```

5. **Update regularly:**
   ```bash
   # Check for updates
   git pull
   make dev-restart
   ```

---

## 📝 Common Tasks

### Import SLS Boundaries

```bash
make import-sls

# Check import
make db-shell
SELECT COUNT(*) FROM "SLSBoundary";
# Should return: 3155
```

### Create Additional Admin Users

```bash
# Method 1: Using script
make create-admin

# Method 2: Direct SQL
make db-shell
INSERT INTO "User" (id, name, email, password, role)
VALUES (
  gen_random_uuid()::text,
  'Admin Name',
  'admin@example.com',
  '$2a$10$...',  -- bcrypt hash
  'ADMIN'
);
```

### Reset Database

```bash
# WARNING: This deletes all data!
docker-compose down -v
docker-compose up -d
make import-sls
make create-admin
```

---

## 📞 Support

Untuk masalah deployment:

1. Check logs: `make logs`
2. Check status: `make status`
3. Lihat troubleshooting section di atas
4. Buka issue di GitHub repository

---

## 📄 Files Structure

```
pustaka/
├── Dockerfile              # Docker build instructions
├── docker-compose.yml      # Service orchestration
├── .dockerignore          # Files to exclude from build
├── .env.production        # Production environment variables
├── Makefile               # Shortcut commands
├── nginx/                 # Nginx configuration (optional)
│   ├── nginx.conf
│   └── ssl/
├── scripts/
│   └── docker-entrypoint.sh
└── data/
    └── final_provbysls_20241.geojson
```

---

**Last Updated:** 13 Desember 2025
**Version:** 1.0.0
**Docker Compose Version:** 3.8
