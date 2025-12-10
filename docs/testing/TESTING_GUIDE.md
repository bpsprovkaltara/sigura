# Testing Guide - PWA & Camera Fix

## ✅ Yang Sudah Diperbaiki

### 1. Kamera Layar Hitam
**Fix yang dilakukan:**
- Menambahkan explicit `.play()` call pada video element
- Menambahkan ideal resolution (1920x1080) untuk kamera
- Menambahkan error handling untuk autoplay

**File:** `src/components/camera/CameraCapture.tsx:28-32`

### 2. PWA Install Button Tidak Muncul
**Fix yang dilakukan:**
- Generate semua PWA icons (72x72 hingga 512x512)
- Menambahkan maskable icons untuk Android
- Menambahkan apple-touch-icon dan favicon
- Update layout.tsx dengan icon links

**Files:**
- `public/icon-*.png` (12 files)
- `src/app/layout.tsx:30-32`

## 🧪 Langkah Testing

### Step 1: Restart Development Server

**PENTING:** Harus restart server agar:
- Service worker ter-generate ulang
- PWA manifest ter-load dengan icons baru
- Cache ter-clear

```bash
# Stop server yang sedang berjalan (Ctrl+C)
# Kemudian jalankan ulang dengan HTTPS:
npm run dev:https
```

Server akan berjalan di:
- HTTP: `http://localhost:3000`
- **HTTPS: `https://192.168.1.84:3001`** ← Akses ini dari Android

### Step 2: Clear Browser Cache di Android

Sebelum test, clear cache Chrome Android:

1. Buka Chrome Android
2. Tap **⋮** (menu) > **Settings**
3. Tap **Privacy and security**
4. Tap **Clear browsing data**
5. Pilih:
   - ✅ Cached images and files
   - ✅ Site settings
6. Tap **Clear data**

**Atau** cara cepat:
1. Buka `https://192.168.1.84:3001`
2. Tap **⋮** > **Settings** > **Site settings**
3. Tap **Clear & reset**

### Step 3: Test PWA Installability

1. Akses `https://192.168.1.84:3001` dari Chrome Android

2. **Check Manifest & Service Worker:**
   - Tap **⋮** > **More tools** > **Developer tools** (jika tersedia)
   - Atau lihat apakah halaman load tanpa error

3. **Install PWA:**
   - Setelah halaman load, tunggu 3-5 detik
   - Akan muncul banner install **atau**
   - Tap **⋮** (menu) di Chrome
   - Seharusnya ada opsi **"Install app"** atau **"Add to Home screen"**
   - Tap untuk install
   - Icon "SE 2026" akan muncul di home screen

**Kriteria PWA Terpenuhi:**
- ✅ HTTPS enabled
- ✅ Manifest.json dengan icons
- ✅ Service worker registered (oleh next-pwa)
- ✅ Start URL valid

### Step 4: Test Kamera

1. Login ke aplikasi (jika perlu)
2. Buka halaman tambah usaha
3. Tap tombol **"Buka Kamera"** atau **Camera icon**
4. Browser akan meminta permission kamera → Tap **"Allow"**

**Yang Seharusnya Terjadi:**
- ✅ Kamera langsung menyala (tidak layar hitam)
- ✅ Preview kamera terlihat jelas
- ✅ Bisa capture foto
- ✅ Foto hasil capture terlihat

**Jika Masih Layar Hitam:**
- Check Console log di Chrome DevTools
- Pastikan permission kamera diberikan:
  - Settings > Apps > Chrome > Permissions > Camera (ON)
- Coba restart Chrome Android
- Coba kamera depan (front) jika kamera belakang gagal

### Step 5: Test Geolocation

1. Buka halaman tambah usaha
2. Aplikasi akan meminta permission lokasi → Tap **"Allow"**

**Yang Seharusnya Terjadi:**
- ✅ Map muncul dengan lokasi saat ini
- ✅ Marker ditampilkan di posisi Anda
- ✅ Bisa drag map untuk ubah lokasi

**Jika Tidak Berfungsi:**
- Pastikan GPS Android aktif
- Pastikan permission lokasi diberikan:
  - Settings > Apps > Chrome > Permissions > Location (Allow)
- Akses via HTTPS (bukan HTTP)

### Step 6: Test PWA Offline Functionality

1. Install PWA ke home screen (lihat Step 3)
2. Buka aplikasi dari icon di home screen
3. Matikan WiFi dan mobile data
4. Buka aplikasi lagi

**Yang Seharusnya Terjadi:**
- ✅ Halaman offline (`/offline.html`) muncul
- ✅ Atau data ter-cache masih bisa diakses

## 🔍 Troubleshooting

### PWA Install Button Masih Tidak Muncul

**Check Console DevTools:**
```javascript
// Di Chrome Android, akses: chrome://inspect
// Atau gunakan Remote Debugging dari Mac
```

**Manual Check:**
1. Akses `https://192.168.1.84:3001/manifest.json`
   - Harus return JSON manifest dengan icons
2. Akses `https://192.168.1.84:3001/sw.js` atau `/workbox-*.js`
   - Harus return service worker code (tidak 404)

**Kemungkinan Penyebab:**
- Service worker tidak ter-register → Restart server
- Manifest.json tidak terbaca → Check console errors
- Icons 404 → Pastikan semua icons ada di `/public`
- Tidak akses via HTTPS → Gunakan `https://` bukan `http://`

### Kamera Masih Layar Hitam

**Debug Steps:**

1. **Check Permission:**
   ```javascript
   // Paste di Console Chrome Android:
   navigator.permissions.query({ name: 'camera' })
     .then(result => console.log('Camera permission:', result.state));
   ```

2. **Check Camera Availability:**
   ```javascript
   navigator.mediaDevices.enumerateDevices()
     .then(devices => {
       const cameras = devices.filter(d => d.kind === 'videoinput');
       console.log('Available cameras:', cameras.length);
     });
   ```

3. **Test Manual Camera Access:**
   ```javascript
   navigator.mediaDevices.getUserMedia({ video: true })
     .then(stream => {
       console.log('Camera access OK!', stream);
       stream.getTracks().forEach(t => t.stop());
     })
     .catch(err => console.error('Camera error:', err));
   ```

**Jika Error:**
- `NotAllowedError` → Permission ditolak, allow di Settings
- `NotFoundError` → Device tidak punya kamera (emulator?)
- `NotReadableError` → Kamera sedang dipakai app lain
- `OverconstrainedError` → Constraint kamera tidak supported

### Service Worker Tidak Ter-Register

**Check di Console:**
```javascript
navigator.serviceWorker.getRegistrations()
  .then(registrations => {
    console.log('SW registered:', registrations.length);
    registrations.forEach(reg => console.log(reg.scope));
  });
```

**Jika Tidak Ada:**
- Restart dev server dengan `npm run dev:https`
- Clear cache Chrome Android
- Check apakah `next-pwa` enabled di `next.config.ts`

## 📊 Checklist Final

Sebelum deploy ke production, pastikan:

- [ ] PWA bisa diinstall dari Chrome Android
- [ ] Icon "SE 2026" muncul di home screen
- [ ] Kamera berfungsi tanpa layar hitam
- [ ] GPS/Geolocation berfungsi
- [ ] Form tambah usaha bisa submit dengan foto
- [ ] Offline page muncul ketika tidak ada internet
- [ ] HTTPS certificate valid (tidak ada warning)

## 🎨 Customisasi Icon (Opsional)

Icon saat ini adalah placeholder dengan teks "SE 2026". Untuk menggunakan logo custom:

1. Siapkan logo dalam format PNG/SVG ukuran minimal 512x512
2. Letakkan di `public/logo.png`
3. Edit `scripts/generate-icons.mjs`:
   ```javascript
   // Ganti createBaseIcon() untuk load dari file:
   const baseIcon = await sharp('public/logo.png')
     .resize(512, 512, { fit: 'contain', background: '#2563eb' })
     .toBuffer();
   ```
4. Run ulang: `node scripts/generate-icons.mjs`
5. Restart server

## 📱 Remote Debugging (Advanced)

Untuk debug langsung dari Mac ke Android:

1. **Enable USB Debugging di Android:**
   - Settings > About phone > Tap "Build number" 7x
   - Settings > Developer options > USB debugging (ON)

2. **Connect via USB ke Mac**

3. **Buka Chrome di Mac:**
   - Akses `chrome://inspect`
   - Pilih device Android Anda
   - Click "inspect" pada tab aplikasi

4. **Lihat Console, Network, Application tabs**

Ini sangat berguna untuk debug PWA manifest, service worker, dan camera API.

## 📝 Notes

- **Development vs Production:** Setup ini untuk development. Di production, gunakan SSL certificate resmi dan `next build` + `next start`.
- **Icon Update:** Jika ganti icon, user yang sudah install PWA perlu uninstall dan install ulang.
- **Cache Strategy:** next-pwa menggunakan workbox dengan cache-first strategy untuk assets static.

## 🆘 Masih Bermasalah?

Jika setelah semua langkah masih ada issue:

1. Check console errors di Chrome Android (via remote debugging)
2. Pastikan Mac dan Android di WiFi yang sama
3. Pastikan IP Mac masih `192.168.1.84` (jika berubah, generate ulang certificate)
4. Try incognito mode di Chrome Android
5. Restart semua (server, Chrome, Android)

Good luck! 🚀
