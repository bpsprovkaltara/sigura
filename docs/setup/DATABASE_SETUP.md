# Database Setup Guide

Aplikasi ini memerlukan PostgreSQL database. Anda memiliki beberapa opsi:

## Opsi 1: Prisma Postgres (Development - Recommended)

Prisma menyediakan database development gratis yang mudah disetup:

```bash
# Install Prisma CLI global (jika belum)
npm install -g prisma

# Start Prisma Postgres (akan membuat database lokal)
npx prisma dev

# Ikuti instruksi di terminal
# Database URL akan otomatis di-generate
```

Setelah selesai, prisma dev akan memberikan DATABASE_URL yang bisa Anda copy ke `.env`

## Opsi 2: Supabase (Free & Recommended untuk Production)

1. **Buat akun di Supabase**: https://supabase.com
2. **Create New Project**
3. **Salin Connection String**:
   - Pergi ke Settings > Database
   - Copy "Connection string" (pilih "Connection pooling" untuk production)
   - Format: `postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres`

4. **Update .env**:
```env
DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres"
```

## Opsi 3: Neon (Serverless Postgres - Free Tier)

1. **Buat akun di Neon**: https://neon.tech
2. **Create Project**
3. **Copy Connection String** dari dashboard
4. **Update .env**

## Opsi 4: PostgreSQL Lokal

Jika Anda sudah install PostgreSQL di komputer:

### macOS (Homebrew)
```bash
brew install postgresql@15
brew services start postgresql@15
createdb pustaka_db
```

### Ubuntu/Debian
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo -u postgres createdb pustaka_db
```

### Windows
Download dari: https://www.postgresql.org/download/windows/

### Update .env
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/pustaka_db"
```

Ganti `password` dengan password PostgreSQL Anda.

## Setelah Setup Database

1. **Push schema ke database**:
```bash
npm run db:push
```

2. **Seed data (buat user admin)**:
```bash
npm run db:seed
```

3. **Jalankan aplikasi**:
```bash
npm run dev
```

4. **Login dengan credentials default**:
   - Email: `admin@bps.go.id`
   - Password: `admin123`

## Verifikasi Database

Cek tabel yang sudah dibuat:
```bash
npm run db:studio
```

Ini akan membuka Prisma Studio di browser untuk melihat data database Anda.

## Troubleshooting

### Error: "User was denied access"
- Database credentials salah
- Database belum dibuat
- Database service tidak running

### Error: "Can't reach database server"
- Database service tidak running
- Firewall blocking connection
- Wrong host/port

### Error: "SSL connection required"
Tambahkan `?sslmode=require` di akhir DATABASE_URL untuk cloud databases.

## Production Deployment

Untuk production, gunakan:
- **Vercel + Vercel Postgres** (terintegrasi langsung)
- **Supabase** (free tier 500MB)
- **Neon** (serverless, auto-suspend saat idle)
- **Railway** (easy deployment)

Jangan lupa update environment variables di platform deployment Anda!
