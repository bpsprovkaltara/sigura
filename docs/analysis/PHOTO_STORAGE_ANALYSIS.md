# Analisa Storage Strategy untuk Foto Geotagging

## Perbandingan: Database vs File System

### 1. Menyimpan Foto di Database (Current: base64/BLOB)

#### ✅ Kelebihan:

**Atomicity & Consistency**
- Foto dan data usaha dalam satu transaksi
- Tidak ada kemungkinan orphaned files
- Rollback mudah jika ada error

**Backup & Recovery**
- Single backup (database saja)
- Restore sederhana
- Data dan foto always in sync

**Deployment Simplicity**
- Tidak perlu konfigurasi file server
- Tidak perlu manage file permissions
- Cocok untuk deployment sederhana

**Offline-First PWA**
- ✅ IndexedDB bisa simpan base64 langsung
- ✅ Sync mudah (satu payload saja)
- ✅ Tidak perlu upload file terpisah

**Security**
- Access control melalui database
- Tidak perlu manage file permissions
- SQL injection prevention sudah built-in

#### ❌ Kekurangan:

**Performance Issues**
```
Database Size dengan 1000 foto:
- Foto asli: ~2MB per foto = 2GB
- Base64 (1.37x): ~2.7MB per foto = 2.7GB
- Database bloat: 2.7GB + metadata

Query Performance:
- SELECT dengan BLOB lambat
- Index size meningkat drastis
- Memory usage tinggi
```

**Scalability**
- Database storage mahal (vs file storage)
- Backup time meningkat signifikan
- Database server load tinggi

**Image Optimization**
- Sulit buat thumbnail otomatis
- Tidak bisa pakai CDN
- Tidak bisa image compression on-the-fly

**Transfer Bandwidth**
```
API Response dengan 10 records:
- Metadata only: ~10KB
- With photos (base64): ~27MB ← Problem!
```

---

### 2. Menyimpan Foto di File System

#### ✅ Kelebihan:

**Performance**
```
Database Size dengan 1000 foto:
- Database: ~100KB (hanya metadata)
- Files: 2GB (terpisah di file system)
- Query speed: 20x lebih cepat
```

**Scalability**
- File storage murah (S3, MinIO, local storage)
- Database tetap lean dan cepat
- Easy horizontal scaling

**Image Optimization**
```
/photos/
  /original/     - 2MB original
  /thumbnail/    - 50KB for list view
  /medium/       - 500KB for detail view
  /compressed/   - 200KB for sync
```

**CDN & Caching**
- Serve photos via CDN (faster)
- Browser caching
- Progressive loading

**API Efficiency**
```
GET /api/businesses:
Response: [
  {
    id: "123",
    name: "Toko Sari",
    photoUrl: "/photos/abc-123.jpg" ← URL only
  }
]
Size: ~10KB vs 27MB
```

#### ❌ Kekurangan:

**Complexity**
- Perlu manage file upload/delete
- Sync file dan database
- Orphaned files possible

**Deployment**
```
Deployment checklist:
- Setup file storage
- Configure permissions
- Setup CDN (optional)
- Backup files + database
```

**Offline-First Challenge**
```
Offline workflow:
1. Capture photo → Save as base64 in IndexedDB
2. When online → Upload file first
3. Get file URL → Save to database
4. Update IndexedDB

vs Database storage:
1. Capture photo → Save as base64 in IndexedDB
2. When online → Sync to database (done!)
```

---

## Rekomendasi untuk SIGURA

### 🎯 **HYBRID APPROACH** (Best of Both Worlds)

#### Strategy:

```
┌─────────────────────────────────────────────────┐
│              Storage Strategy                   │
├─────────────────────────────────────────────────┤
│                                                 │
│  📱 Mobile/Offline:                             │
│     → IndexedDB (base64) ← Quick storage        │
│                                                 │
│  🔄 Sync Process:                               │
│     → Upload to File Storage                    │
│     → Get photoUrl                              │
│     → Save to Database (URL only)               │
│     → Keep compressed version in photoBlob      │
│                                                 │
│  💾 Database:                                   │
│     ✅ photoUrl (file path) ← Primary           │
│     ✅ photoBlob (compressed base64) ← Backup   │
│                                                 │
│  📁 File System:                                │
│     /uploads/photos/                            │
│       /2025/12/09/                              │
│         abc-123-original.jpg (2MB)              │
│         abc-123-compressed.jpg (200KB)          │
│         abc-123-thumbnail.jpg (50KB)            │
│                                                 │
└─────────────────────────────────────────────────┘
```

#### Implementation:

**Database Schema:**
```typescript
interface Business {
  // ... other fields
  photoUrl?: string;        // Primary: File path
  photoBlob?: string;       // Backup: Compressed base64 (max 200KB)
  photoThumbnail?: string;  // Thumbnail base64 (max 20KB)
}
```

**Upload Flow:**
```typescript
async function uploadPhoto(base64: string, businessId: string) {
  // 1. Compress photo
  const compressed = await compressImage(base64, { maxSizeMB: 0.2 });
  const thumbnail = await createThumbnail(base64, { size: 150 });

  // 2. Upload original to file storage
  const fileName = `${businessId}-${Date.now()}.jpg`;
  const filePath = await uploadToFileSystem(base64, fileName);

  // 3. Save to database
  await prisma.business.update({
    where: { id: businessId },
    data: {
      photoUrl: filePath,           // /uploads/photos/2025/12/09/abc-123.jpg
      photoBlob: compressed,         // Compressed base64 (200KB)
      photoThumbnail: thumbnail,     // Thumbnail base64 (20KB)
    }
  });
}
```

**Benefits:**
- ✅ Fast API (send thumbnail only for list view)
- ✅ Offline backup (compressed version in DB)
- ✅ Best performance (files for serving)
- ✅ Easy recovery (photoBlob as fallback)
- ✅ CDN ready (serve photoUrl via CDN)

---

## Rekomendasi Spesifik untuk SIGURA

### Phase 1: Current (MVP) - Keep Base64 ✅

**Rationale:**
- Aplikasi masih development/testing
- Jumlah data masih kecil (< 1000 records)
- Deployment simplicity penting
- Offline-first critical
- Team size kecil

**Keep:**
```typescript
photoBlob: string;  // base64
```

### Phase 2: Production (Scale) - Hybrid Approach 🎯

**When to migrate:**
- Data > 5,000 records
- Foto total > 10GB
- Performance issues muncul
- Multiple users concurrent

**Implementation:**
```typescript
photoUrl: string;        // /uploads/photos/...
photoBlob: string;       // Compressed backup
photoThumbnail: string;  // Quick preview
```

### Phase 3: Enterprise Scale - Full File Storage + CDN

**When:**
- Data > 50,000 records
- Multi-region deployment
- Need CDN
- High concurrent users

**Stack:**
```
- MinIO / S3 for file storage
- CDN (CloudFlare, Fastly)
- Database: URLs only
- Thumbnail generation service
```

---

## Estimasi Ukuran Data untuk SIGURA

### Scenario: Sensus Ekonomi 2026 Kalimantan Utara

**Target Data:**
```
Estimasi usaha di Kaltara: ~50,000 usaha
Foto per usaha: 1 foto
Ukuran rata-rata foto: 2MB
```

**Storage Calculation:**

#### Option A: Base64 in Database
```
50,000 usaha × 2.7MB (base64) = 135 GB database
Database cost: ~$100-200/month
Backup size: 135 GB
Query performance: Slow
```

#### Option B: File Storage
```
Database: 50,000 × 1KB (metadata) = 50 MB
Files: 50,000 × 2MB = 100 GB
File storage cost: ~$10-20/month
Backup: 50MB (DB) + 100GB (files)
Query performance: Fast
```

#### Option C: Hybrid (Recommended)
```
Database:
  - URLs: 50,000 × 100 bytes = 5 MB
  - Compressed: 50,000 × 200KB = 10 GB
  - Thumbnails: 50,000 × 20KB = 1 GB
  Total: ~11 GB

Files: 100 GB (original)
Total: 111 GB vs 135 GB (base64)
Performance: ✅ Fast
Cost: ✅ Optimal
Offline support: ✅ Yes (compressed in DB)
```

---

## Migration Path (Jika Ingin Migrasi)

### Step 1: Add photoUrl field
```sql
ALTER TABLE "Business"
ADD COLUMN "photoUrl" TEXT,
ADD COLUMN "photoThumbnail" TEXT;
```

### Step 2: Create upload directory
```bash
mkdir -p public/uploads/photos
chmod 755 public/uploads/photos
```

### Step 3: Implement upload handler
```typescript
// src/app/api/upload/route.ts
export async function POST(req: Request) {
  const formData = await req.formData();
  const file = formData.get('photo') as File;

  // Save to /public/uploads/photos/
  const filePath = await saveFile(file);

  return NextResponse.json({
    photoUrl: filePath
  });
}
```

### Step 4: Gradual migration
```typescript
// Keep both for backward compatibility
interface Business {
  photoUrl?: string;    // New
  photoBlob?: string;   // Legacy, keep as backup
}

// Serve logic
function getPhotoUrl(business: Business) {
  return business.photoUrl ||
         `data:image/jpeg;base64,${business.photoBlob}`;
}
```

---

## Kesimpulan

### Untuk SIGURA Saat Ini: **KEEP BASE64** ✅

**Alasan:**
1. ✅ Aplikasi masih development
2. ✅ Data < 1,000 records
3. ✅ Offline-first critical
4. ✅ Deployment simplicity
5. ✅ Small team

**Action:** No change needed now

---

### Untuk SIGURA Production: **HYBRID APPROACH** 🎯

**Migration trigger:**
- Data > 5,000 records
- Performance issues
- Storage cost concerns

**Benefits:**
- 📈 Better scalability
- ⚡ Faster performance
- 💰 Lower cost
- 🔄 Offline still supported

---

### Storage Cost Comparison (50K records)

| Approach | DB Size | File Size | Monthly Cost | Performance |
|----------|---------|-----------|--------------|-------------|
| Base64 | 135 GB | 0 | $150-250 | ⚠️ Slow |
| File Only | 50 MB | 100 GB | $15-25 | ✅ Fast |
| **Hybrid** | **11 GB** | **100 GB** | **$30-50** | **✅ Fast** |

---

**Rekomendasi Final:**
1. **Now (< 5K data):** Keep base64 ✅
2. **Production (5K-50K):** Migrate to Hybrid 🎯
3. **Enterprise (> 50K):** Full file storage + CDN 🚀

---

**Last Updated:** 9 Desember 2025
**Version:** 0.1.0
