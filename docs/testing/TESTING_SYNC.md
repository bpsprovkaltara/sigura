# Testing Fitur Sync - Sinkronisasi Data Offline ke Server

## Overview

Fitur sync memungkinkan data geotagging yang tersimpan secara offline (di IndexedDB) untuk disinkronisasi ke database server saat koneksi internet tersedia.

## Arsitektur Sync

### Dual Storage System

```
┌─────────────────────────────────────────────┐
│           Data Flow                         │
├─────────────────────────────────────────────┤
│                                             │
│  [User Input]                               │
│       ↓                                     │
│  [Submit Form]                              │
│       ↓                                     │
│  ┌─────────────┐                            │
│  │  Try Save   │                            │
│  │  to Server  │ → Success → ✅ isSynced=true│
│  └─────────────┘                            │
│       ↓ Failed                              │
│  ┌─────────────┐                            │
│  │  Save to    │                            │
│  │  IndexedDB  │ → ⚠️ isSynced=false        │
│  └─────────────┘                            │
│       ↓                                     │
│  [Data Offline]                             │
│       ↓ Click Sync                          │
│  ┌─────────────┐                            │
│  │  Sync to    │                            │
│  │  Server     │ → ✅ Update isSynced=true  │
│  └─────────────┘                            │
│                                             │
└─────────────────────────────────────────────┘
```

### Database Fields

**Business Model:**
- `syncedAt: DateTime?` - NULL = offline/unsynced, NOT NULL = synced
- `createdAt: DateTime` - Waktu data dibuat
- `updatedAt: DateTime` - Waktu data diupdate

**IndexedDB (Local):**
- `isSynced: boolean` - true = sudah sync, false = belum sync
- `syncedAt: Date?` - Timestamp saat sync

## Testing dengan NPM Scripts

### 1. Cek Status Sync

```bash
npm run test:sync
```

**Output:**
```
📊 Total businesses in database: 3
   ✅ Synced: 3
   ⏳ Unsynced (offline): 0

📋 Unsynced businesses:
   (list of unsynced data if any)

📊 Statistics by user:
   Test User (test@sigura.local)
      Total: 3
      Synced: 3
      Unsynced: 0
```

### 2. Create Test Offline Data

```bash
npm run create:offline-data
```

**Output:**
```
📦 Creating test offline data...
👤 Using user: Test User

Creating offline businesses (without syncedAt):
   ✅ Toko Sari Rasa
      syncedAt: null ← OFFLINE

✅ Created 3 offline businesses
```

**Data yang dibuat:**
- Toko Sari Rasa (UMK, Retail)
- Warung Makan Bahagia (UMK, Restaurant)
- Bengkel Motor Jaya (UMK, Service)

### 3. Simulate Sync Process

```bash
npm run simulate:sync
```

**Output:**
```
🔄 Simulating Sync Process...

📦 Found 3 unsynced businesses:
   1. Toko Sari Rasa
      SyncedAt: null ← Will be updated

🔄 Starting sync process...
✅ Successfully synced 3 businesses!

📊 Final Statistics:
   Total businesses: 3
   ✅ Synced: 3
   ⏳ Unsynced: 0
```

## Testing dengan UI (Web App)

### Skenario 1: Save Data Saat Online

**Steps:**
1. Login ke aplikasi: `https://192.168.1.84:3001/login`
2. Klik "Tambah Usaha"
3. Ambil foto dengan camera
4. Isi form data usaha
5. Klik "Simpan Data"

**Expected Result:**
```
✅ Data berhasil disimpan ke database!
```

**Verification:**
- Data tersimpan di PostgreSQL database dengan `syncedAt` terisi
- Data tersimpan di IndexedDB dengan `isSynced = true`

### Skenario 2: Save Data Saat Offline

**Steps:**
1. **Matikan server** atau disconnect internet
2. Buka aplikasi (akan menggunakan cached version - PWA)
3. Klik "Tambah Usaha"
4. Ambil foto dengan camera
5. Isi form data usaha
6. Klik "Simpan Data"

**Expected Result:**
```
⚠️ Tersimpan secara lokal. Data akan disinkronkan saat online.
```

**Verification:**
- Data TIDAK tersimpan di PostgreSQL database
- Data tersimpan di IndexedDB dengan `isSynced = false`
- Check IndexedDB: F12 → Application → IndexedDB → SiguraDB → businesses

### Skenario 3: Sync Data Offline ke Server

**Prerequisite:**
- Ada data offline (dari Skenario 2)
- Server sudah online

**Steps:**
1. Klik tombol **"Sync"** di pojok kanan atas aplikasi
2. Tunggu proses sync

**Expected Result:**
```
✅ Berhasil sinkronisasi 3 data
```

**Verification:**
- Data masuk ke PostgreSQL database dengan `syncedAt` terisi
- Flag `isSynced` di IndexedDB berubah jadi `true`
- Jumlah unsynced data di Sync button berkurang

## API Endpoints

### POST `/api/businesses/sync`

**Request:**
```json
{
  "businesses": [
    {
      "id": 1,
      "name": "Toko Sari Rasa",
      "ownerName": "Budi Santoso",
      "address": "Jl. Sudirman No. 123",
      "category": "UMK",
      "kbli": "47111",
      "status": "ACTIVE",
      "latitude": 2.8374,
      "longitude": 117.3645,
      "accuracy": 15.5,
      "photoBlob": "data:image/png;base64,...",
      "slsCode": "65020500020024",
      "createdAt": "2025-12-09T06:40:36.586Z"
    }
  ]
}
```

**Response (Success):**
```json
{
  "success": true,
  "synced": 3,
  "errors": 0,
  "syncedBusinesses": [
    {
      "localId": 1,
      "serverId": "cmiy7qhmq00011fyl88ba0tow"
    }
  ],
  "errorDetails": []
}
```

**Response (Partial Success):**
```json
{
  "success": true,
  "synced": 2,
  "errors": 1,
  "syncedBusinesses": [...],
  "errorDetails": [
    {
      "business": "Toko XYZ",
      "error": "Validation failed"
    }
  ]
}
```

## Komponen Sync

### 1. SyncButton Component
**File:** `src/components/sync/SyncButton.tsx`

**Features:**
- Auto-detect unsynced data count
- Loading state during sync
- Success/error indicator
- Retry capability

### 2. API Sync Route
**File:** `src/app/api/businesses/sync/route.ts`

**Features:**
- Batch sync (multiple records at once)
- Error handling per record
- Preserve original `createdAt` timestamp
- Auto-set `syncedAt` timestamp

### 3. IndexedDB Integration
**File:** `src/lib/db.ts`

**Schema:**
```typescript
interface Business {
  id?: number;
  name: string;
  // ... other fields
  isSynced: boolean;      // Flag for sync status
  syncedAt?: Date;        // Timestamp when synced
}
```

## Verifikasi Data Sync

### Menggunakan Prisma Studio

```bash
npm run db:studio
```

1. Buka: http://localhost:5555
2. Pilih table **Business**
3. Cek kolom:
   - `createdAt` - Waktu original data dibuat
   - `syncedAt` - Waktu data di-sync (NULL = unsynced)
   - `updatedAt` - Waktu terakhir update

### Menggunakan SQL Query

```bash
psql -U fachri -d sigura_dev
```

```sql
-- Check sync status
SELECT
  name,
  "ownerName",
  "createdAt",
  "syncedAt",
  CASE
    WHEN "syncedAt" IS NULL THEN 'OFFLINE'
    ELSE 'SYNCED'
  END as status
FROM "Business"
ORDER BY "createdAt" DESC;

-- Count by sync status
SELECT
  COUNT(CASE WHEN "syncedAt" IS NOT NULL THEN 1 END) as synced,
  COUNT(CASE WHEN "syncedAt" IS NULL THEN 1 END) as unsynced,
  COUNT(*) as total
FROM "Business";
```

### Menggunakan Browser DevTools (IndexedDB)

1. Buka aplikasi web
2. Press `F12`
3. Go to **Application** tab
4. Expand **IndexedDB** → **SiguraDB** → **businesses**
5. Check `isSynced` field:
   - `true` = Data sudah sync ke server
   - `false` = Data masih offline, perlu sync

## Test Cases

### Test Case 1: Online Save
- ✅ Data saved to server immediately
- ✅ syncedAt field populated
- ✅ IndexedDB isSynced = true

### Test Case 2: Offline Save
- ✅ Data saved to IndexedDB only
- ✅ syncedAt = NULL in database (if any)
- ✅ IndexedDB isSynced = false
- ✅ User warned about offline mode

### Test Case 3: Sync Single Record
- ✅ Unsynced data transferred to server
- ✅ syncedAt timestamp updated
- ✅ IndexedDB flag updated to isSynced = true

### Test Case 4: Sync Multiple Records
- ✅ Batch sync succeeds
- ✅ All records get syncedAt timestamp
- ✅ Sync count accurate

### Test Case 5: Partial Sync Failure
- ✅ Some records sync successfully
- ✅ Failed records remain unsynced
- ✅ Error details logged
- ✅ User notified of partial success

### Test Case 6: Duplicate Prevention
- ✅ Already synced data not re-sent
- ✅ isSynced flag checked before sync

## Performance Considerations

### Batch Size
- Sync in batches of 10-20 records
- Prevent timeout on large datasets
- Show progress bar for large syncs

### Photo Size
- Photos stored as base64 (~1.3x original size)
- Consider compression for photos > 1MB
- Limit photo resolution (e.g., 1920x1080)

### Network Retry
- Retry failed syncs automatically (max 3 attempts)
- Exponential backoff between retries
- Queue system for reliability

## Troubleshooting

### Sync Button Not Working
```bash
# Check if user is logged in
# Check browser console for errors
# Verify API endpoint accessible
curl -X POST https://192.168.1.84:3001/api/businesses/sync
```

### Data Not Syncing
```bash
# Check IndexedDB has unsynced data
# Verify server is running
# Check authentication session

npm run test:sync  # Check server-side status
```

### Duplicate Data
```bash
# This shouldn't happen, but if it does:
# Check for duplicate entries in database

SELECT name, COUNT(*)
FROM "Business"
GROUP BY name
HAVING COUNT(*) > 1;
```

## Best Practices

1. **Always Show Sync Status**
   - Badge showing unsynced count
   - Visual indicator (cloud icon with slash when offline)

2. **Auto-Sync on Connection**
   - Detect online/offline status
   - Auto-trigger sync when back online

3. **Preserve Timestamps**
   - Keep original `createdAt` from offline data
   - Set `syncedAt` when syncing
   - Don't override user's original data time

4. **Error Handling**
   - Log all sync errors
   - Allow retry for failed records
   - Don't delete offline data until confirmed synced

5. **User Feedback**
   - Clear messaging about sync status
   - Progress indication for large syncs
   - Success confirmation

---

**Last Updated:** 9 Desember 2025
**Version:** 0.1.0
**Status:** ✅ Tested & Working
