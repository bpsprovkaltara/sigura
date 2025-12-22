# Fix untuk Masalah Delete/Update CRUD

## Masalah yang Ditemukan

Ketika menghapus atau mengupdate data usaha yang sudah ter-sync ke PostgreSQL, data di server **tidak ikut terhapus/terupdate**. Data hanya terhapus dari IndexedDB (local storage) saja.

## Penyebab

Ada 2 masalah utama:

1. **Tidak ada tracking Server ID**: IndexedDB tidak menyimpan ID dari PostgreSQL setelah sync, sehingga tidak tahu ID mana yang harus dihapus/update di server.

2. **SyncButton tidak menyimpan serverId**: Saat sync berhasil, API mengembalikan `serverId`, tetapi `SyncButton` tidak menyimpannya ke IndexedDB.

## Solusi yang Diterapkan

### 1. Menambahkan field `serverId` di IndexedDB

**File**: `src/lib/db.ts`

```typescript
export interface Business {
    id?: number;
    serverId?: string; // ✅ Field baru untuk menyimpan PostgreSQL ID
    // ... fields lainnya
}
```

Database di-upgrade ke version 2 untuk menambahkan index `serverId`.

### 2. Menyimpan `serverId` saat sync

**File**: `src/components/sync/SyncButton.tsx`

```typescript
// Update flag isSynced dan serverId di IndexedDB
for (const syncedBusiness of result.syncedBusinesses) {
    await db.businesses.update(syncedBusiness.localId, {
        serverId: syncedBusiness.serverId, // ✅ Sekarang disimpan
        isSynced: true,
        syncedAt: new Date(),
    });
}
```

**File**: `src/lib/sync.ts`

Sama seperti di atas, menyimpan `serverId` dari response API.

### 3. Update handler Delete & Update

**Files**: `src/app/businesses/page.tsx` dan `src/components/map/Map.tsx`

Sekarang delete/update mengecek:
- Jika business punya `serverId` → hapus/update di server dulu via API
- Jika business ter-sync tapi **tidak** punya `serverId` → warning di console, hapus/update lokal saja
- Baru hapus/update di IndexedDB

```typescript
const handleDelete = async (id: number) => {
    const business = await db.businesses.get(id);

    if (business?.isSynced && business.serverId) {
        // ✅ Hapus dari server
        await fetch(`/api/businesses/${business.serverId}`, {
            method: "DELETE",
        });
    } else if (business?.isSynced && !business.serverId) {
        // ⚠️ Warning untuk data lama
        console.warn("Run 'npm run fix:serverids' to fix old synced data");
    }

    // Hapus dari lokal
    await db.businesses.delete(id);
};
```

## Migrasi Data Lama

Untuk data yang **sudah ter-sync sebelum fix ini**, jalankan script migration:

```bash
npm run fix:serverids
```

Script ini akan:
1. Membaca semua business dari IndexedDB yang `isSynced: true` tapi tidak punya `serverId`
2. Mengambil semua business dari PostgreSQL
3. Matching berdasarkan `latitude`, `longitude`, dan `name`
4. Update IndexedDB dengan `serverId` yang sesuai

**Output contoh:**

```
🔧 Starting Server ID Fix for Synced Businesses

📋 Step 1: Finding synced businesses without serverId...
  Found 15 synced businesses without serverId

📋 Step 2: Fetching businesses from PostgreSQL...
  Found 20 businesses on server

📋 Step 3: Matching and updating...
  ✅ Updated: Toko ABC (local ID: 1, server ID: cm123abc)
  ✅ Updated: Warung XYZ (local ID: 2, server ID: cm456def)
  ...

📊 Summary
  Total synced without serverId: 15
  ✅ Successfully updated: 15
  ⚠️  Not found on server: 0

✅ Server ID fix completed!
```

## Testing

Script test CRUD sudah dibuat dan semua pass:

```bash
npm run test:crud
```

**Test Results:**
- ✅ CREATE: Business created successfully
- ✅ READ: Business fetched by ID
- ✅ READ: Filter businesses by userId
- ✅ UPDATE: Business fields updated
- ✅ UPDATE: Partial update
- ✅ DELETE: Business removed from database
- ✅ CASCADE: User still exists after business delete

## Flow Lengkap Sekarang

### Alur CREATE (Tambah)
1. User tambah business offline → disimpan di IndexedDB dengan `isSynced: false`
2. User klik Sync → kirim ke `/api/businesses` atau `/api/businesses/sync`
3. Server simpan ke PostgreSQL, return `serverId`
4. IndexedDB di-update: `isSynced: true`, `serverId: "cuid123"`

### Alur UPDATE (Edit)
1. User edit business
2. Cek: apakah `isSynced: true` dan ada `serverId`?
   - **Ya** → Update di server via `PATCH /api/businesses/{serverId}`, lalu update lokal
   - **Tidak** → Update lokal saja
3. Update di IndexedDB

### Alur DELETE (Hapus)
1. User hapus business
2. Cek: apakah `isSynced: true` dan ada `serverId`?
   - **Ya** → Hapus di server via `DELETE /api/businesses/{serverId}`, lalu hapus lokal
   - **Tidak** → Hapus lokal saja
3. Hapus dari IndexedDB

## Cara Verifikasi Fix Berhasil

1. **Tambah business baru**:
   ```
   - Buat business → sync → cek IndexedDB (harus ada serverId)
   - Cek PostgreSQL → data ada
   ```

2. **Hapus business**:
   ```
   - Hapus business yang sudah sync → cek PostgreSQL → data harus terhapus
   ```

3. **Edit business**:
   ```
   - Edit business yang sudah sync → cek PostgreSQL → data harus terupdate
   ```

## Catatan Penting

- **Data baru** (sync setelah fix): Otomatis punya `serverId`, delete/update akan langsung bekerja
- **Data lama** (sync sebelum fix): Perlu jalankan `npm run fix:serverids` dulu
- Jika delete/update data lama tanpa serverId, akan ada **warning di console** dan hanya hapus/update lokal

## Commands Baru

```bash
npm run test:crud        # Test CRUD operations
npm run fix:serverids    # Populate serverId for old synced data
```
