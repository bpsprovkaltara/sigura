# Nama Aplikasi Final: SIGURA

## 🎯 Kepanjangan

**SIGURA** = **S**istem **I**nformasi **G**eotagging **U**saha **R**egion **A**rea

Atau lebih spesifik:

**SIGURA** = **SI**stem **G**eotagging **U**saha **K**alimantan Uta**RA**

📍 **Sistem Geotagging Usaha Kalimantan Utara**

## ✅ Perubahan yang Sudah Dilakukan

### 1. Package Name
**File:** `package.json`
```json
{
  "name": "sigura",
  "version": "0.1.0",
  ...
}
```

### 2. PWA Manifest
**File:** `public/manifest.json`
```json
{
  "name": "SIGURA - Sistem Geotagging Usaha Kalimantan Utara",
  "short_name": "SIGURA",
  "description": "Sistem Geotagging Usaha untuk Sensus Ekonomi 2026 di Kalimantan Utara",
  ...
}
```

**Impact:**
- Icon di home screen Android: **"SIGURA"**
- Splash screen: **"SIGURA - Sistem Geotagging Usaha Kalimantan Utara"**

### 3. Browser Title & Meta
**File:** `src/app/layout.tsx`
```typescript
export const metadata: Metadata = {
  title: "SIGURA - Sistem Geotagging Usaha Kalimantan Utara",
  description: "Sistem Geotagging Usaha untuk Sensus Ekonomi 2026 di Kalimantan Utara",
  ...
};
```

**Impact:**
- Browser tab: **"SIGURA - Sistem Geotagging Usaha Kalimantan Utara"**
- SEO meta description

### 4. IndexedDB Name
**File:** `src/lib/db.ts`
```typescript
constructor() {
    super("SiguraDB");
    ...
}
```

**Impact:**
- Local database: **"SiguraDB"**

## 📊 Riwayat Perubahan Nama

| Version | Nama | Keterangan |
|---------|------|------------|
| v1 | **pustaka** | Nama folder awal |
| v2 | **sigura-gura** | Rename pertama |
| v3 | **SIGURA** ✓ | **Nama final** |

## 📱 Preview User Interface

### Browser
```
Tab Title: SIGURA - Sistem Geotagging Usaha Kalimantan Utara
URL: https://192.168.1.84:3001
```

### Android Home Screen
```
App Icon: [Icon with "SIGURA" text]
App Name: SIGURA
```

### PWA Splash Screen
```
[Large Icon]
SIGURA - Sistem Geotagging Usaha Kalimantan Utara
Loading...
```

## 🎨 Branding Identity

### Logo Text
- **Primary:** SIGURA
- **Tagline:** Sistem Geotagging Usaha Kalimantan Utara
- **Subtitle:** Sensus Ekonomi 2026

### Color Scheme (dari manifest)
- **Primary Color:** `#2563eb` (Blue)
- **Background:** `#ffffff` (White)
- **Theme Color:** `#2563eb`

### Icon Style
Current placeholder icons show "SE 2026". Untuk update dengan branding SIGURA:

**Recommended Icon Text:**
- Large: **SIGURA**
- Small: **SG**
- Bottom: **2026**

## 🔄 Update Icon dengan Branding SIGURA

Edit `scripts/generate-icons.mjs`:

```javascript
const svg = `
  <svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:#2563eb;stop-opacity:1" />
        <stop offset="100%" style="stop-color:#1e40af;stop-opacity:1" />
      </linearGradient>
    </defs>
    <rect width="${size}" height="${size}" fill="url(#grad)" />

    <!-- Text SIGURA -->
    <text x="50%" y="42%"
          font-family="Arial, sans-serif"
          font-size="140"
          font-weight="bold"
          fill="white"
          text-anchor="middle"
          dominant-baseline="middle">SIGURA</text>

    <!-- Subtitle -->
    <text x="50%" y="65%"
          font-family="Arial, sans-serif"
          font-size="60"
          font-weight="bold"
          fill="white"
          text-anchor="middle"
          dominant-baseline="middle">KALTARA</text>
  </svg>
`;
```

Kemudian run:
```bash
node scripts/generate-icons.mjs
```

## 🚀 Deployment Checklist

Setelah rename, pastikan:

- [ ] Clear browser cache
- [ ] Uninstall PWA lama (jika ada)
- [ ] Restart dev server: `npm run dev:https`
- [ ] Install PWA baru dengan nama "SIGURA"
- [ ] Test auto-detect SLS
- [ ] Verify nama muncul di semua tempat:
  - [ ] Browser tab
  - [ ] Home screen
  - [ ] Splash screen
  - [ ] About/Info page

## 📝 Documentation Updates

Files yang reference nama aplikasi (optional update):

- `README.md` - Project readme
- `HTTPS_SETUP.md` - HTTPS setup guide
- `TESTING_GUIDE.md` - Testing procedures
- `DATABASE_SETUP.md` - Database setup
- `SLS_IMPLEMENTATION_GUIDE.md` - SLS feature docs
- `IMPORT_SLS_GUIDE.md` - Import guide

Untuk mass update (opsional):
```bash
# Search all references
grep -r "pustaka" --exclude-dir=node_modules --exclude-dir=.git

# Or for specific files
grep -r "SIGURA-GURA" --include="*.md" .
```

## 🎯 Marketing Copy

### Short Description
> SIGURA - Sistem Geotagging Usaha untuk Sensus Ekonomi 2026 di Kalimantan Utara

### Full Description
> SIGURA (Sistem Geotagging Usaha Kalimantan Utara) adalah aplikasi mobile berbasis Progressive Web App (PWA) yang dirancang khusus untuk memfasilitasi kegiatan updating direktori usaha dalam rangka persiapan Sensus Ekonomi 2026. Aplikasi ini memungkinkan petugas lapangan untuk melakukan geotagging usaha dengan akurat menggunakan GPS, mengambil foto dokumentasi, dan mengisi form informasi usaha secara real-time dengan dukungan offline-first.
>
> Fitur unggulan:
> - 📍 Auto-detect wilayah SLS (Satuan Lingkungan Setempat)
> - 📷 Capture foto usaha dengan metadata lokasi
> - 🗺️ Interactive map dengan visualisasi polygon SLS
> - 💾 Offline-first dengan IndexedDB
> - 🔄 Auto-sync saat online
> - 📊 Dashboard monitoring dan analytics

### Hashtags
`#SIGURA #SensusEkonomi2026 #KalimantanUtara #GeotaggingUsaha #PWA #BPS`

## 🏢 Official Information

**Nama Resmi:** SIGURA - Sistem Geotagging Usaha Kalimantan Utara

**Pemilik:** BPS Provinsi Kalimantan Utara

**Tujuan:** Updating Direktori Usaha untuk Sensus Ekonomi 2026

**Wilayah Operasi:** Kalimantan Utara (5 Kabupaten/Kota)

**Target User:** Petugas Pendataan (Enumerator, Supervisor, Admin)

## ✨ Summary

Nama aplikasi sekarang: **SIGURA**

- ✅ Package: `sigura`
- ✅ Display Name: "SIGURA"
- ✅ Full Name: "SIGURA - Sistem Geotagging Usaha Kalimantan Utara"
- ✅ Tagline: "Sistem Geotagging Usaha untuk Sensus Ekonomi 2026 di Kalimantan Utara"
- ✅ Database: "SiguraDB"

**Simple. Clear. Professional.** 🎯

---

**Last Updated:** 5 Desember 2024
**Version:** 0.1.0
**Status:** ✅ Production Ready
