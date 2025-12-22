# Debugging Delete Operation

## Langkah Testing Manual

Saya sudah menambahkan **logging detail** di console untuk membantu debugging. Ikuti langkah berikut:

### 1. Tambah Geotagging Usaha Baru

1. Buka aplikasi di browser
2. Tambah business baru melalui form
3. **Jangan sync dulu** - business akan disimpan di IndexedDB dengan `isSynced: false`

### 2. Buka Browser Console

Tekan `F12` atau klik kanan → Inspect → tab Console

### 3. Sync Data ke Server

1. Klik tombol "Sync Data"
2. **Perhatikan log di console**, harus muncul:

```
🔄 SYNC RESPONSE: {
  synced: 1,
  errors: 0,
  syncedBusinesses: [
    { localId: 1, serverId: "cmjgl..." }
  ]
}

📝 Updating local ID 1 with serverId: cmjgl...

✅ Verified update: {
  localId: 1,
  serverId: "cmjgl...",
  isSynced: true
}
```

**PENTING:** Catat `serverId` yang muncul (format: `cmjgl...`)

### 4. Verifikasi di IndexedDB

Di browser console, jalankan:

```javascript
// Buka IndexedDB
const db = await new Promise((resolve) => {
  const request = indexedDB.open("SiguraDB");
  request.onsuccess = () => resolve(request.result);
});

// Get all businesses
const tx = db.transaction("businesses", "readonly");
const store = tx.objectStore("businesses");
const all = await new Promise((resolve) => {
  const req = store.getAll();
  req.onsuccess = () => resolve(req.result);
});

// Show business yang baru di-sync
console.table(all.map(b => ({
  id: b.id,
  name: b.name,
  serverId: b.serverId,
  isSynced: b.isSynced
})));
```

Pastikan business Anda punya **`serverId`** yang terisi!

### 5. Hapus Business

1. Klik tombol Delete pada business yang baru saja di-sync
2. **Perhatikan log di console**, harus muncul:

```
🗑️  DELETE OPERATION START
   Business ID (local): 1
   Business data: {
     name: "Test Business",
     isSynced: true,
     serverId: "cmjgl...",
     syncedAt: "2024-..."
   }
   ✅ Business is synced with serverId: cmjgl...
   🔄 Calling DELETE API...
   📡 API Response status: 200
   ✅ Deleted from server successfully
   🔄 Deleting from IndexedDB...
   ✅ Deleted from IndexedDB
🗑️  DELETE OPERATION COMPLETE
```

### 6. Verifikasi di PostgreSQL

Jalankan command ini untuk cek apakah data benar-benar terhapus:

```bash
npm run test:delete-api
```

Atau langsung query database dengan `serverId` yang Anda catat tadi:

```bash
# Ganti cmjgl... dengan serverId yang Anda catat
psql $DATABASE_URL -c "SELECT * FROM \"Business\" WHERE id = 'cmjgl...';"
```

Harusnya return **0 rows** (data terhapus).

## Troubleshooting

### Case 1: serverId tidak tersimpan saat sync

**Symptom di console:**
```
✅ Verified update: {
  localId: 1,
  serverId: undefined,  ← MASALAH!
  isSynced: true
}
```

**Solusi:**
- Pastikan API `/api/businesses/sync` mengembalikan `serverId`
- Check response di Network tab (F12 → Network)
- Pastikan IndexedDB versi 2 (ada field serverId)

### Case 2: Delete tidak memanggil API

**Symptom di console:**
```
🗑️  DELETE OPERATION START
   ...
   ⚠️ Business is synced but has no serverId  ← MASALAH!
   ℹ️  Business not synced or no serverId, deleting locally only
```

**Solusi:**
- Ini terjadi karena serverId tidak tersimpan
- Jalankan: `npm run fix:serverids` untuk populate serverId dari data lama
- Atau re-sync data (hapus lokal, sync ulang dari server)

### Case 3: API DELETE dipanggil tapi gagal

**Symptom di console:**
```
🗑️  DELETE OPERATION START
   ...
   🔄 Calling DELETE API...
   📡 API Response status: 401  ← MASALAH! (atau 403, 404, 500)
   ❌ API DELETE failed: { error: "..." }
```

**Solusi:**
- **401/403**: Session expired atau tidak punya permission
  - Logout dan login kembali
  - Check role user (ENUMERATOR hanya bisa hapus data sendiri)
- **404**: serverId tidak ditemukan di database
  - Data mungkin sudah dihapus sebelumnya
  - Atau serverId salah
- **500**: Server error
  - Check console server untuk detail error

### Case 4: API berhasil tapi data masih ada di PostgreSQL

**Symptom:**
```
Console log: ✅ Deleted from server successfully
Query database: Data masih ada!
```

**Solusi:**
- Mungkin ada business lain dengan ID yang mirip
- Pastikan query menggunakan **exact serverId**
- Check apakah soft-delete diaktifkan (seharusnya tidak)

## Quick Test Script

Gunakan script yang sudah saya buat untuk test otomatis:

```bash
# Test CRUD operations (termasuk delete)
npm run test:crud

# Test API delete khusus
npm run test:delete-api

# Fix serverId untuk data lama
npm run fix:serverids
```

## Yang Harus Dilaporkan

Jika masih ada masalah, screenshot atau copy:

1. **Console log** lengkap saat:
   - Sync operation
   - Delete operation

2. **IndexedDB state** (dari script di Step 4)

3. **Network tab** untuk request:
   - POST `/api/businesses/sync`
   - DELETE `/api/businesses/{id}`

4. **Database state**:
   ```bash
   psql $DATABASE_URL -c "SELECT id, name, \"syncedAt\" FROM \"Business\" ORDER BY \"createdAt\" DESC LIMIT 5;"
   ```

Dengan informasi ini saya bisa identify masalah dengan lebih presisi.
