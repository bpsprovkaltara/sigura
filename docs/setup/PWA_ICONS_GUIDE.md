# PWA Icons Generation Guide

Untuk membuat aplikasi ini berfungsi optimal sebagai PWA, Anda perlu membuat icon dengan berbagai ukuran.

## Ukuran Icon yang Dibutuhkan

- 72x72
- 96x96
- 128x128
- 144x144
- 152x152
- 192x192
- 384x384
- 512x512
- 192x192 (maskable)
- 512x512 (maskable)

## Cara Membuat Icons

### Opsi 1: Menggunakan Online Tool
1. Kunjungi https://www.pwabuilder.com/imageGenerator
2. Upload logo/icon Anda (minimal 512x512 px)
3. Download semua icon yang dihasilkan
4. Pindahkan semua file ke folder `public/`

### Opsi 2: Menggunakan Logo Placeholder
Buat logo sederhana dengan:
- Background: Biru (#2563eb)
- Icon: Simbol peta atau marker putih
- Format: PNG dengan transparansi

### Opsi 3: Menggunakan ImageMagick (Command Line)
```bash
# Install ImageMagick terlebih dahulu
# macOS: brew install imagemagick
# Ubuntu: sudo apt-get install imagemagick

# Jalankan dari direktori public/
convert -size 512x512 xc:#2563eb -fill white -font Arial-Bold -pointsize 200 -gravity center -annotate +0+0 "📍" icon-512x512.png
convert icon-512x512.png -resize 192x192 icon-192x192.png
convert icon-512x512.png -resize 384x384 icon-384x384.png
convert icon-512x512.png -resize 152x152 icon-152x152.png
convert icon-512x512.png -resize 144x144 icon-144x144.png
convert icon-512x512.png -resize 128x128 icon-128x128.png
convert icon-512x512.png -resize 96x96 icon-96x96.png
convert icon-512x512.png -resize 72x72 icon-72x72.png

# Untuk maskable icons (dengan padding)
convert icon-512x512.png -gravity center -background transparent -extent 640x640 -resize 512x512 icon-maskable-512x512.png
convert icon-maskable-512x512.png -resize 192x192 icon-maskable-192x192.png
```

## Notes
- Maskable icons harus memiliki safe area (padding) untuk berbagai bentuk icon di Android
- Icon harus memiliki kontras yang baik untuk visibility di berbagai background
- Test icon di berbagai device untuk memastikan terlihat baik
