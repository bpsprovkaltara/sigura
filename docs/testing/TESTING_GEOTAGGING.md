# Testing Fitur Save Geotagging ke Database

## Setup Database

Database lokal sudah dikonfigurasi dan siap digunakan:

```bash
Database: sigura_dev
Host: localhost:5432
User: fachri
Status: ✅ Connected
```

### Data yang Sudah Ada
- ✅ 3,155 SLS Boundaries (untuk auto-detection)
- ✅ 2 Users (Test User + Admin SIGURA)

## Login Credentials

### Admin User
```
Email: admin@sigura.local
Password: admin123
Role: ADMIN
NIP: 198888888
```

## Cara Testing Fitur Geotagging

### 1. Start Development Server

```bash
# Start HTTPS server (required for camera & GPS)
npm run dev:https
```

Server akan berjalan di:
- **HTTP**: http://localhost:3000
- **HTTPS**: https://192.168.1.84:3001 (untuk akses dari Android)

### 2. Login ke Aplikasi

1. Buka browser: `https://192.168.1.84:3001/login`
2. Login dengan credentials admin di atas
3. Setelah login, akan redirect ke halaman home

### 3. Test Geotagging Workflow

#### A. Capture Photo dengan GPS
1. Klik tombol **"Tambah Usaha"** atau kamera icon
2. **Allow Camera & GPS** permission
3. Arahkan kamera ke objek usaha
4. Klik tombol capture photo
5. Sistem akan:
   - ✅ Mengambil foto
   - ✅ Mengambil koordinat GPS (latitude, longitude)
   - ✅ Mencatat akurasi GPS
   - ✅ **Auto-detect SLS** dari koordinat

#### B. Isi Form Data Usaha
Form akan muncul dengan informasi:
- Foto yang sudah diambil
- Koordinat GPS
- **SLS terdeteksi** (jika dalam wilayah SLS)

Isi form:
- Nama Usaha: `Toko Sari Rasa`
- Nama Pemilik: `Budi Santoso`
- Alamat: `Jl. Sudirman No. 123`
- Kategori: `UMK` atau `UMB`
- Kode KBLI: `47111`
- Status: `ACTIVE`

#### C. Simpan ke Database
Klik tombol **"Simpan Data"**

**Sistem akan:**
1. ✅ Save ke **backend database** (PostgreSQL)
2. ✅ Save ke **IndexedDB** (local storage)
3. ✅ Foto disimpan sebagai **base64** (photoBlob)
4. ✅ SLS code otomatis tersimpan

**Success Message:**
```
✅ Data berhasil disimpan ke database!
```

**Offline Mode:**
Jika tidak ada internet/server error:
```
⚠️ Tersimpan secara lokal. Data akan disinkronkan saat online.
```

### 4. Verifikasi Data Tersimpan

#### Menggunakan Prisma Studio
```bash
npm run db:studio
```

Buka: http://localhost:5555

**Check di table `Business`:**
- name ✓
- ownerName ✓
- address ✓
- category ✓
- kbli ✓
- status ✓
- latitude ✓
- longitude ✓
- accuracy ✓
- photoBlob ✓ (base64 image)
- slsCode ✓ (auto-detected)
- userId ✓
- syncedAt ✓

#### Menggunakan SQL Query
```bash
# Connect to database
psql -U fachri -d sigura_dev

# Check businesses
SELECT
  id,
  name,
  "ownerName",
  category,
  "slsCode",
  latitude,
  longitude,
  "createdAt"
FROM "Business"
ORDER BY "createdAt" DESC
LIMIT 5;
```

## Fitur yang Sudah Diimplementasikan

### ✅ Save to Database
- [x] API endpoint `/api/businesses` (POST)
- [x] Authentication required (NextAuth session)
- [x] Save photo as base64 (photoBlob)
- [x] Save GPS coordinates (latitude, longitude, accuracy)
- [x] Save SLS code (auto-detected)
- [x] Link to user (userId)

### ✅ Offline Support
- [x] Save to IndexedDB if backend fails
- [x] Sync flag (isSynced: true/false)
- [x] User notification about save status

### ✅ SLS Auto-Detection
- [x] Point-in-polygon detection
- [x] 3,155 SLS boundaries loaded
- [x] Real-time detection while capturing
- [x] Auto-populate slsCode field

## Data Flow

```
[Camera Capture]
    ↓ (photo + GPS)
[SLS Auto-Detection]
    ↓ (detect SLS from coordinates)
[Form Entry]
    ↓ (user fills data)
[Submit]
    ↓
┌─────────────────┐
│  Save to        │
│  Backend DB     │ ← Primary
│  (PostgreSQL)   │
└─────────────────┘
    ↓ success
┌─────────────────┐
│  Save to        │
│  IndexedDB      │ ← Offline backup
│  (isSynced=true)│
└─────────────────┘
    ↓
[Success Message]
```

**Offline Mode:**
```
[Submit]
    ↓ (backend fail)
┌─────────────────┐
│  Save to        │
│  IndexedDB      │ ← Fallback
│  (isSynced=false)│
└─────────────────┘
    ↓
[Warning Message]
```

## Troubleshooting

### Camera Black Screen
- ✅ Already fixed (useEffect + video.play())
- Make sure using HTTPS

### GPS Not Working
- Make sure using HTTPS
- Check browser permission
- Try on Android device (better GPS)

### Save Failed
Check logs:
```bash
# Browser console
F12 → Console → Look for errors

# Server logs
# Terminal where npm run dev:https is running
```

### Database Connection Failed
```bash
# Test connection
npm run test:db

# Check Prisma Studio
npm run db:studio
```

## Expected Results

After successful geotagging:

1. **Database Record:**
   - ✓ Business saved in PostgreSQL
   - ✓ Photo stored as base64
   - ✓ GPS coordinates saved
   - ✓ SLS code linked

2. **Local Storage:**
   - ✓ Copy in IndexedDB
   - ✓ Marked as synced

3. **User Feedback:**
   - ✓ Success alert
   - ✓ Form reset
   - ✓ Return to map view

## Next Steps

1. Test end-to-end workflow on Android device
2. Test offline mode (airplane mode)
3. Implement sync functionality for offline data
4. Add export functionality
5. Add photo compression (optional, jika file terlalu besar)

---

**Last Updated:** 8 Desember 2025
**Version:** 0.1.0
**Status:** ✅ Ready for Testing
