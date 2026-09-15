# Setup HTTPS untuk Development PWA

Panduan ini menjelaskan cara setup HTTPS untuk development agar PWA dapat diakses dari perangkat Android dengan akses penuh ke kamera dan lokasi.

## 🔧 Setup di Mac (Sudah Selesai)

Setup berikut sudah dikonfigurasi:

- ✅ mkcert terinstall
- ✅ SSL certificates ter-generate untuk `localhost` dan `192.168.1.84`
- ✅ PWA enabled di development mode
- ✅ Script `dev:https` tersedia

## 📱 Setup di Android

Untuk mengakses aplikasi dari Android dengan fitur lengkap (kamera, lokasi, PWA install), ikuti langkah berikut:

### 1. Install mkcert CA Certificate di Android

**Cara 1: Melalui File Transfer (Recommended)**

1. Di Mac, export root certificate:
   ```bash
   mkcert -CAROOT
   ```

2. Copy file `rootCA.pem` dari folder yang ditampilkan ke Android:
   ```bash
   # Contoh: Copy ke folder Downloads
   cp "$(mkcert -CAROOT)/rootCA.pem" ~/Downloads/mkcert-root-ca.crt
   ```

3. Transfer file `mkcert-root-ca.crt` ke Android melalui:
   - AirDrop (jika Mac dan Android support)
   - Email ke diri sendiri
   - Google Drive / Cloud storage
   - USB cable

4. **PENTING: Cara Install yang Benar (Android 11+)**
   Jangan langsung buka file dari notifikasi. Ikuti langkah ini:
   - Buka **Settings** di HP
   - Cari menu **Security** atau **Biometrics and security**
   - Pilih **Encryption & credentials** (atau **Other security settings**)
   - Pilih **Install from storage** / **Install a certificate**
   - Pilih **CA certificate** (bukan User certificate atau VPN/App user cert)
   - Jika muncul warning "Your data won't be private", pilih **Install anyway**
   - Masukkan PIN/Pattern HP anda
   - Pilih file `mkcert-root-ca.crt` yang tadi di-transfer

5. **Untuk Android Lama (< 11)**
   - Buka file `mkcert-root-ca.crt` langsung
   - Beri nama: `mkcert Local CA`
   - Pilih penggunaan: `VPN and apps`
   - Klik **OK/Install**

**Cara 2: Melalui QR Code**

1. Install `qrencode` di Mac:
   ```bash
   brew install qrencode
   ```

2. Generate QR code dari certificate:
   ```bash
   cat "$(mkcert -CAROOT)/rootCA.pem" | qrencode -t UTF8
   ```

3. Scan QR code menggunakan Android, save file, dan install certificate

### 2. Verifikasi Certificate Terinstall

Di Android, buka:
```
Settings > Security > Encryption & credentials > User credentials
```

Pastikan `mkcert Local CA` muncul di daftar.

### 3. Jalankan Development Server

Di Mac, jalankan server dengan HTTPS:

```bash
npm run dev:https
```

Server akan berjalan di:
- HTTP: `http://localhost:3000` (Next.js dev server)
- HTTPS: `https://localhost:3001` (SSL proxy)
- HTTPS (network): `https://192.168.1.84:3001` (accessible dari Android)

### 4. Akses dari Android

1. Pastikan Android dan Mac terhubung ke **WiFi yang sama**

2. Di Chrome Android, buka:
   ```
   https://192.168.1.84:3001
   ```

3. Jika certificate sudah terinstall dengan benar, halaman akan terbuka tanpa warning

4. Sekarang Anda bisa:
   - ✅ Akses kamera
   - ✅ Akses lokasi (GPS)
   - ✅ Install PWA (tombol "Install app" akan muncul)

## 🔍 Troubleshooting

### "Your connection is not private" di Chrome Android

**Penyebab:** Certificate belum terinstall di Android

**Solusi:**
- Pastikan certificate sudah diinstall dengan benar (lihat langkah 1 & 2)
- Restart Chrome Android setelah install certificate

### Kamera/Lokasi masih tidak berfungsi

**Penyebab:** Mengakses via HTTP bukan HTTPS

**Solusi:**
- Pastikan menggunakan `https://` (bukan `http://`)
- Pastikan mengakses port `3001` (SSL proxy), bukan `3000`

### Tidak bisa akses (Connection Refused / Timeout)
**Gejala:** Loading terus menerus atau "This site can't be reached" (ERR_CONNECTION_TIMED_OUT).

**Penyebab:** Firewall Mac memblok koneksi dari HP.

**Solusi:**
1. Matikan Firewall sementara untuk test:
   ```bash
   sudo /usr/libexec/ApplicationFirewall/socketfilterfw --setglobalstate off
   ```
2. Atau izinkan node:
   - Buka **System Settings** > **Network** > **Firewall**
   - Klik **Options**
   - Pastikan "Block all incoming connections" **OFF**
   - Klik "+" dan tambahkan `node` (biasanya di `/usr/local/bin/node` atau via `which node`)
   - Set ke "Allow incoming connections"

### "Your connection is not private" (NET::ERR_CERT_AUTHORITY_INVALID)
**Penyebab:** CA Certificate belum terinstall dengan benar sebagai **Root CA**.

**Solusi:**
- Uninstall certificate lama di Android (User credentials)
- Install ulang menggunakan langkah **"Cara Install yang Benar (Android 11+)"** di atas.
- Pastikan memilih **CA Certificate**, bukan "VPN and apps user certificate".

**Atau** add exception untuk Node.js di:
```
System Settings > Network > Firewall > Options > Add Node.js
```

### PWA Install button tidak muncul

**Checklist:**
- ✅ Mengakses via HTTPS
- ✅ Manifest.json terbaca (check di Chrome DevTools > Application > Manifest)
- ✅ Service Worker registered (check di Chrome DevTools > Application > Service Workers)
- ✅ Icons tersedia di `/public` folder

## 📝 Catatan Penting

1. **Certificate Expiry**: Certificate yang di-generate valid selama 3 tahun (sampai 5 March 2028)

2. **IP Address Berubah**: Jika IP Mac berubah, generate ulang certificate:
   ```bash
   cd certs
   mkcert localhost 127.0.0.1 <IP_BARU> ::1
   ```

3. **Production**: Jangan gunakan setup ini untuk production. Untuk production, gunakan HTTPS certificate resmi dari Let's Encrypt atau penyedia SSL lainnya.

4. **Security**: mkcert CA hanya untuk local development. Jangan share `rootCA-key.pem` ke siapapun.

## 🎯 Testing PWA Features

Setelah setup berhasil, test fitur-fitur berikut:

- [ ] Akses kamera untuk foto usaha
- [ ] Akses GPS untuk geotagging
- [ ] Install PWA ke home screen Android
- [ ] Offline functionality
- [ ] Push notifications (jika diimplementasikan)

## 📚 Resources

- [mkcert Documentation](https://github.com/FiloSottile/mkcert)
- [PWA Installation Criteria](https://web.dev/install-criteria/)
- [Geolocation API](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API)
- [Camera API (MediaDevices)](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
