# Quick Start - 5 Menit

Panduan cepat untuk menjalankan aplikasi dalam 5 menit.

## 1. Setup Database (Pilih Salah Satu)

### Opsi A: Supabase (Paling Mudah - Recommended) ⭐

1. Buka https://supabase.com dan daftar (gratis)
2. Klik **"New project"**
3. Isi:
   - Name: `pustaka`
   - Database Password: (buat password kuat, simpan!)
   - Region: Southeast Asia (Singapore)
4. Tunggu ~2 menit sampai project dibuat
5. Pergi ke **Settings > Database**
6. Scroll ke **"Connection string"** > Pilih **"Connection pooling"**
7. Mode: `Session`
8. Copy connection string (akan seperti ini):
   ```
   postgresql://postgres.xxxxx:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres
   ```

### Opsi B: Prisma Postgres Dev (Development)

```bash
npx prisma dev
# Ikuti instruksi, akan otomatis generate DATABASE_URL
```

## 2. Update .env

Edit file `.env` dan update DATABASE_URL:

```env
DATABASE_URL="postgresql://postgres.xxxxx:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres"

# Jangan ubah yang ini:
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="5Jddd3FFJuA5Xuli5p/U//Ke+104L6IEr0Xirkbrozc="
```

⚠️ **PENTING**: Ganti `[YOUR-PASSWORD]` dengan password yang Anda buat di step 3!

## 3. Push Database Schema

```bash
npm run db:push
```

Output yang benar:
```
✔ Generated Prisma Client
✔ The database is now in sync with the schema
```

## 4. Seed Admin User

```bash
npm run db:seed
```

Output:
```
Admin user created: admin@bps.go.id
Enumerator user created: enumerator@bps.go.id
```

## 5. Jalankan Aplikasi

```bash
npm run dev
```

## 6. Buka Browser

Buka: http://localhost:3000

Anda akan di-redirect ke `/login`

## 7. Login

Gunakan credentials default:

**Admin:**
- Email: `admin@bps.go.id`
- Password: `admin123`

**Enumerator:**
- Email: `enumerator@bps.go.id`
- Password: `enumerator123`

## 8. Mulai Geotagging! 🎉

Setelah login:
1. Klik tombol **"+"** di pojok kanan bawah
2. Izinkan akses kamera dan lokasi
3. Foto usaha
4. Isi form data usaha
5. Simpan!

Data akan tersimpan di IndexedDB (offline).
Klik tombol **"Sync"** di pojok kanan atas untuk upload ke server.

## Troubleshooting Cepat

### "Invalid credentials"
- Pastikan sudah run `npm run db:seed`
- Email dan password case-sensitive

### "Can't reach database"
- Cek DATABASE_URL di .env
- Pastikan tidak ada typo
- Pastikan password benar

### "User denied access"
- Database belum di-push: run `npm run db:push`

### Prisma error saat build
```bash
rm -rf .next node_modules/.prisma
npm install
npx prisma generate
npm run dev
```

## Next Steps

- ✅ Ganti password default (halaman profile)
- ✅ Generate PWA icons (lihat `PWA_ICONS_GUIDE.md`)
- ✅ Tambah user baru (halaman admin)
- ✅ Upload batas SLS (GeoJSON)
- ✅ Deploy ke production

Lihat `README.md` untuk dokumentasi lengkap!
