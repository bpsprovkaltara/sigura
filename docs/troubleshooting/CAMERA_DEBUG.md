# Camera Debugging Guide

## 🔧 Fix yang Sudah Dilakukan

### Masalah: Black Screen di Kamera

**Root Cause:** Race condition antara video element rendering dan stream assignment.

**Perbaikan:**

1. **Pisahkan Stream Assignment dari Video Rendering**
   - Sebelumnya: Stream di-assign ke video SEBELUM video element ter-render
   - Sekarang: Menggunakan useEffect untuk assign stream SETELAH video ter-render

2. **Tambahkan onLoadedMetadata Handler**
   - Menunggu video metadata loaded sebelum play
   - Memastikan video sudah siap display stream

3. **Tambahkan muted Attribute**
   - Browser modern memblokir autoplay video dengan audio
   - Dengan `muted`, autoplay akan work

4. **Constraint Fallback**
   - Jika ideal resolution (1920x1080) tidak supported, fallback ke basic constraints
   - Menghindari error pada device dengan kamera terbatas

5. **Validation Before Capture**
   - Check videoWidth/videoHeight sebelum capture
   - Mencegah capture foto hitam jika video belum siap

## 🧪 Cara Test dengan Console Log

### 1. Akses dari Chrome Android

Buka `https://192.168.1.84:3001` di Chrome Android

### 2. Enable Remote Debugging

**Di Android:**
1. Settings > Developer Options > USB Debugging (ON)
2. Connect ke Mac via USB

**Di Mac:**
1. Buka Chrome
2. Akses `chrome://inspect`
3. Pilih device Android
4. Click "inspect" pada tab aplikasi Anda

### 3. Monitor Console Logs

Setelah remote debugging aktif, Anda akan melihat logs berikut:

**Saat Buka Kamera:**
```
Requesting camera access...
Camera access granted with ideal resolution
Camera settings: {width: 1920, height: 1080, facingMode: "environment", deviceId: "..."}
Stream assigned to video element
Video metadata loaded, ready to display
```

**Jika Ideal Resolution Gagal:**
```
Requesting camera access...
Ideal constraints failed, trying basic constraints: OverconstrainedError
Camera access granted with basic constraints
Camera settings: {width: 1280, height: 720, facingMode: "environment", deviceId: "..."}
Stream assigned to video element
Video metadata loaded, ready to display
```

**Saat Capture Foto:**
```
Capturing photo: {width: 1920, height: 1080, readyState: 4}
Photo captured, data length: 234567
Stopping camera stream
Track stopped: video
```

### 4. Check Stream Status Manual

Paste di Console Chrome Android:

```javascript
// Check camera permissions
navigator.permissions.query({ name: 'camera' })
  .then(result => console.log('Camera permission:', result.state));

// List available cameras
navigator.mediaDevices.enumerateDevices()
  .then(devices => {
    const cameras = devices.filter(d => d.kind === 'videoinput');
    console.log('Available cameras:', cameras);
  });

// Test camera access manually
navigator.mediaDevices.getUserMedia({
  video: { facingMode: 'environment' }
})
  .then(stream => {
    console.log('✅ Camera access OK!');
    const track = stream.getVideoTracks()[0];
    const settings = track.getSettings();
    console.log('Settings:', settings);
    // Stop stream
    stream.getTracks().forEach(t => t.stop());
  })
  .catch(err => {
    console.error('❌ Camera error:', err.name, err.message);
  });
```

## 🐛 Common Errors & Solutions

### NotAllowedError: Permission denied

**Penyebab:** User menolak permission kamera

**Solusi:**
1. Buka Chrome > Settings > Site settings
2. Cari `https://192.168.1.84:3001`
3. Permissions > Camera > Allow
4. Refresh page dan coba lagi

**Atau** via Android Settings:
```
Settings > Apps > Chrome > Permissions > Camera > Allow
```

### NotFoundError: Requested device not found

**Penyebab:** Device tidak punya kamera (emulator?)

**Solusi:**
- Test di physical device, bukan emulator
- Pastikan kamera fisik tidak rusak (test dengan Camera app)

### NotReadableError: Could not start video source

**Penyebab:** Kamera sedang digunakan aplikasi lain

**Solusi:**
1. Close aplikasi lain yang menggunakan kamera
2. Restart Chrome Android
3. Restart device jika perlu

### OverconstrainedError: Constraints could not be satisfied

**Penyebab:** Constraint video tidak supported device

**Solusi:**
- Fix sudah otomatis fallback ke basic constraints
- Jika masih error, coba tanpa facingMode:
  ```javascript
  { video: true }
  ```

### Video Element Shows Black Screen

**Penyebab:** Video dimensions = 0 atau stream tidak ter-assign

**Debug:**
```javascript
// Check video element
const video = document.querySelector('video');
console.log('Video:', {
  videoWidth: video.videoWidth,
  videoHeight: video.videoHeight,
  readyState: video.readyState,
  paused: video.paused,
  srcObject: video.srcObject
});
```

**Solusi:**
1. Pastikan `video.srcObject` ada (not null)
2. Pastikan `video.videoWidth > 0` dan `video.videoHeight > 0`
3. Pastikan `video.readyState >= 2` (HAVE_CURRENT_DATA)
4. Jika paused, call `video.play()`

### AbortError: Starting videoinput failed

**Penyebab:** Camera initialization aborted (rare)

**Solusi:**
1. Retry camera access
2. Check if device has hardware acceleration issues
3. Try different browser (Samsung Internet, Firefox)

## 📊 Video ReadyState Values

Video element memiliki readyState property:

- `0` HAVE_NOTHING: No data available
- `1` HAVE_METADATA: Metadata loaded (dimensions known)
- `2` HAVE_CURRENT_DATA: Current frame available
- `3` HAVE_FUTURE_DATA: Some future data available
- `4` HAVE_ENOUGH_DATA: Enough data to play

**Minimum untuk display:** `readyState >= 1`
**Minimum untuk capture:** `readyState >= 2`

## 🔍 Advanced Debugging

### Check Video Constraints Support

```javascript
// Check supported constraints
const supported = navigator.mediaDevices.getSupportedConstraints();
console.log('Supported constraints:', supported);

// Test specific constraint
if (supported.facingMode) {
  console.log('✅ facingMode supported');
} else {
  console.log('❌ facingMode NOT supported');
}
```

### Monitor Video Track State

```javascript
// Get video track
const stream = videoElement.srcObject;
if (stream) {
  const track = stream.getVideoTracks()[0];

  console.log('Track state:', track.readyState); // 'live' or 'ended'
  console.log('Track enabled:', track.enabled);
  console.log('Track muted:', track.muted);

  // Listen for track events
  track.addEventListener('ended', () => console.log('Track ended'));
  track.addEventListener('mute', () => console.log('Track muted'));
  track.addEventListener('unmute', () => console.log('Track unmuted'));
}
```

### Measure Camera Latency

```javascript
console.time('camera-init');

navigator.mediaDevices.getUserMedia({ video: true })
  .then(stream => {
    console.timeEnd('camera-init');
    // Typical: 500ms - 2000ms
    stream.getTracks().forEach(t => t.stop());
  });
```

## 🎯 Testing Checklist

Setelah fix, test semua scenario berikut:

- [ ] Kamera menyala tanpa black screen
- [ ] Preview kamera terlihat jelas (tidak hitam)
- [ ] Capture foto berhasil
- [ ] Foto hasil capture terlihat (tidak hitam)
- [ ] Retake foto berfungsi
- [ ] Close kamera berfungsi (stream berhenti)
- [ ] Buka kamera lagi setelah close (tidak error)
- [ ] Test dengan kamera depan dan belakang
- [ ] Test dengan deny permission (error handling benar)
- [ ] Test dengan kamera sedang dipakai app lain
- [ ] Test di berbagai device Android (jika ada)

## 📱 Device-Specific Issues

### Samsung Devices

- Kadang perlu explicit `getUserMedia` call 2x
- Browser Samsung Internet lebih stable daripada Chrome

### Xiaomi/Redmi Devices

- MIUI security: Perlu allow permission di Security app juga
- Settings > Apps > Manage apps > Chrome > Permissions

### Huawei Devices (tanpa Google Services)

- Mungkin perlu Huawei Browser
- HMS Core permissions berbeda

### Low-End Devices

- Ideal resolution mungkin tidak supported
- Fallback akan automatically ke lower resolution
- Capture mungkin lebih lambat (normal)

## 💡 Performance Tips

### Reduce Resolution untuk Low-End Devices

Edit constraints di `CameraCapture.tsx`:

```javascript
video: {
  facingMode: "environment",
  width: { ideal: 1280 },  // Lower dari 1920
  height: { ideal: 720 }   // Lower dari 1080
}
```

### Reduce JPEG Quality

Edit di capturePhoto:

```javascript
canvas.toDataURL("image/jpeg", 0.6); // Lower dari 0.8
```

Balance antara file size dan quality.

## 🆘 Masih Black Screen?

Jika setelah semua fix masih black screen:

1. **Restart Development Server**
   ```bash
   # Stop server (Ctrl+C)
   npm run dev:https
   ```

2. **Hard Refresh di Chrome Android**
   - Chrome menu > Settings > Site settings
   - Pilih site Anda
   - Clear & reset

3. **Check Browser Console**
   - Lihat error message detail
   - Check logs yang saya tambahkan

4. **Test di Browser Lain**
   - Samsung Internet
   - Firefox for Android
   - Opera

5. **Test di Device Lain**
   - Mungkin issue hardware-specific

6. **Simplify Constraints**
   - Coba `{ video: true }` tanpa options
   - Jika work, berarti issue di constraints

## 📞 Reporting Issues

Jika masih ada masalah, kumpulkan info berikut:

- Device: Brand, model, Android version
- Browser: Chrome version
- Console logs: Copy semua error messages
- Screenshot: Black screen atau error
- Network: Akses via HTTPS atau HTTP?
- Permissions: Camera permission status
- Other apps: Aplikasi kamera lain berfungsi?

Format:
```
Device: Samsung Galaxy A52, Android 13
Browser: Chrome 120.0.6099.144
Issue: Black screen setelah allow permission
Logs: [paste console logs]
Permissions: Camera = Allowed
Other apps: Default Camera app works fine
```

Good luck debugging! 🔍
