---
name: Sigura
description: Antarmuka pengumpulan data spasial — navy struktural, aksen amber, permukaan datar.
colors:
  primary: "#1F3347"
  primary-foreground: "#FFFFFF"
  secondary: "#5B6B7A"
  secondary-foreground: "#FFFFFF"
  accent: "#FEBD26"
  accent-foreground: "#000000"
  background: "oklch(0.98 0.003 250)"
  foreground: "oklch(0.145 0 0)"
  card: "oklch(1 0 0)"
  muted: "oklch(0.97 0.003 250)"
  muted-foreground: "oklch(0.556 0 0)"
  border: "oklch(0.90 0.005 250)"
  destructive: "oklch(0.577 0.245 27.325)"
  ring: "#FEBD26"
  sidebar: "#1F3347"
  sidebar-foreground: "#FFFFFF"
  sidebar-primary: "#FEBD26"
  sidebar-accent: "#2C4157"
  sidebar-border: "#34506B"
typography:
  headline:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: "calc(2 / 1.5)"
    letterSpacing: "normal"
  title:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: "calc(1.75 / 1.25)"
    letterSpacing: "normal"
  body:
    fontFamily: "Figtree, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "calc(1.25 / 0.875)"
    letterSpacing: "normal"
  label:
    fontFamily: "Figtree, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "normal"
  code:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: "calc(1 / 0.75)"
    letterSpacing: "normal"
rounded:
  sm: "calc(0.625rem - 4px)"
  md: "calc(0.625rem - 2px)"
  lg: "0.625rem"
  xl: "calc(0.625rem + 4px)"
  full: "9999px"
spacing:
  xs: "6px"
  sm: "8px"
  sm2: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "color-mix(in oklab, #1F3347 90%, transparent)"
    textColor: "{colors.primary-foreground}"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.secondary-foreground}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-secondary-hover:
    backgroundColor: "color-mix(in oklab, #5B6B7A 80%, transparent)"
    textColor: "{colors.secondary-foreground}"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-outline-hover:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
  input-field:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "4px 12px"
    height: "36px"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
    padding: "24px"
  badge-default:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  nav-item:
    textColor: "color-mix(in oklab, #FFFFFF 80%, transparent)"
    rounded: "{rounded.full}"
    padding: "12px"
  nav-item-hover:
    backgroundColor: "{colors.sidebar-primary}"
    textColor: "#FFFFFF"
  nav-item-active:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
    rounded: "{rounded.full}"
    padding: "12px"
---

# Sistem Desain SIGURA

## Identitas dan karakter

**Arah karakter: "The Survey Desk"**

Meja kerja petugas statistik: daftar kegiatan, formulir, dan submission yang dibaca sebagai prosedur, bukan halaman yang menjual produk. Nama ini berasal dari konteks desain incumbent yang telah dikonsolidasikan. Sistem visual yang berjalan ada di aplikasi Next.js di root repositori (`src/app/globals.css`, `src/components`), bukan di `services/gis`. Paket itu hanya API; tidak ada stylesheet. Berkas ini tetap di root karena resolver memperlakukan `services/gis` sebagai pewaris path desain root. Jangan menulis `DESIGN.md` kedua di dalam `services/gis`.

Navy `#1F3347` memikul struktur: sidebar, tombol utama, dan header. Amber `#FEBD26` adalah satu-satunya aksen, untuk item nav yang sedang aktif, cincin fokus, tanda logo, dan tombol ciut sidebar. Permukaan lain tinggal tenang: latar hampir putih, teks gelap, kartu putih dengan garis rambut. dokumen desain incumbent menolak klise pemasaran (teks gradien, kisi kartu seragam, ubin metrik pahlawan, alis huruf kapital) dan biru portal pemerintah yang pudar.

**Ciri utama:**
- Navy untuk struktur; amber hanya untuk perhatian, bukan bidang besar
- Kartu dan input hampir datar; bayangan memisahkan permukaan, tidak mengangkat saat hover
- Ukuran kerja dominan `text-sm` (0.875rem); judul halaman admin umumnya `text-2xl`
- Satu keluarga huruf, Figtree, dimuat lewat `next/font` di `src/app/layout.tsx`
- Di bawah 48rem, navigasi pindah ke bilah bawah; sidebar desktop disembunyikan

## Stack visual

Tailwind CSS 4.3.3, komponen shadcn/Radix, Figtree dari next/font/google,
MapLibre GL dan tw-animate-css. Sumber warna/radius aktual
[src/app/globals.css](src/app/globals.css); primitive
[button](src/components/ui/button.tsx), [input](src/components/ui/input.tsx),
[card](src/components/ui/card.tsx), serta navigasi di src/components/layout.
YAML frontmatter adalah token normatif tema terang; tabel tema gelap mencatat
override CSS. PRODUCT/DESIGN hanya di root, termasuk untuk GIS API.

## Token warna

Palet institusional: satu gelap struktural, satu amber, dan netral dingin pada hue 250. Nilai di depan adalah `:root` di `src/app/globals.css`. Tema `.dark` mengubah permukaan aplikasi, bukan sidebar.

### Utama
- **Ledger Navy** (`#1F3347`): `--primary` dan `--sidebar`. Tombol default, latar sidebar, dan header aplikasi.

### Sekunder
- **Field Slate** (`#5B6B7A`): `--secondary`. Tombol sekunder. Bukan bidang besar.

### Aksen
- **Field Amber** (`#FEBD26`): `--accent`, `--ring`, dan `--sidebar-primary`. Item nav aktif (`bg-accent` dengan teks `#000000`), cincin fokus, logo di sidebar, dan hover item nav yang tidak aktif (`hover:bg-sidebar-primary` dengan teks putih). `--sidebar-accent` (`#2C4157`) ada di CSS tetapi tidak dipakai komponen mana pun.

### Netral
- **Cool Paper** (`oklch(0.98 0.003 250)`): `--background`.
- **Card** (`oklch(1 0 0)`): `--card` dan `--popover`.
- **Muted** (`oklch(0.97 0.003 250)`): `--muted`.
- **Ink** (`oklch(0.145 0 0)`): `--foreground`.
- **Muted Ink** (`oklch(0.556 0 0)`): `--muted-foreground`.
- **Hairline** (`oklch(0.90 0.005 250)`): `--border`. Di tema terang `--input` sama dengan nilai ini.
- **Sidebar border** (`#34506B`): garis pemisah sidebar.

Destruktif di tema terang adalah `oklch(0.577 0.245 27.325)` dengan teks `#FFFFFF`.

### Aturan
**Aturan Satu Amber.** `#FEBD26` tidak mengisi halaman atau tombol default. Pemakaian yang ada di kode: nav aktif, hover nav idle, cincin fokus, logo, dan tombol ciut sidebar.

Di `.dark`, sidebar tetap `#1F3347` / `#FEBD26` / `#2C4157` / `#34506B`. Yang berubah hanya permukaan aplikasi:

| Token | Terang (`:root`) | Gelap (`.dark`) |
|---|---|---|
| background | `oklch(0.98 0.003 250)` | `oklch(0.17 0.02 250)` |
| foreground | `oklch(0.145 0 0)` | `oklch(0.93 0.006 250)` |
| card | `oklch(1 0 0)` | `oklch(0.21 0.025 250)` |
| primary | `#1F3347` | `oklch(0.46 0.055 250)` |
| secondary | `#5B6B7A` | `oklch(0.35 0.035 250)` |
| muted | `oklch(0.97 0.003 250)` | `oklch(0.25 0.02 250)` |
| muted-foreground | `oklch(0.556 0 0)` | `oklch(0.72 0.02 250)` |
| accent / ring | `#FEBD26` | `#FEBD26` |
| destructive | `oklch(0.577 0.245 27.325)` | `oklch(0.70 0.19 22)` |
| border | `oklch(0.90 0.005 250)` | `oklch(0.30 0.025 250)` |
| input | `oklch(0.90 0.005 250)` | `oklch(0.32 0.025 250)` |

`src/app/layout.tsx` juga mengirim `themeColor` meta `#F7F8FA` (terang) dan `#0E1721` (gelap). Itu bukan token CSS.

## Tipografi

**Huruf utama:** Figtree (`next/font/google`, variabel `--font-figtree`, dipasang ke `--font-sans`)
**Huruf label:** Figtree yang sama. Komponen `Label` adalah `text-sm font-medium leading-none`, bukan mono.
**Huruf kode:** tumpukan mono bawaan Tailwind. Dipakai pada kode wilayah (`font-mono text-xs`), bukan pada label formulir.

Tidak ada font display terpisah. Kelas `font-heading` di sidebar tidak didefinisikan di CSS; yang terpasang tetap Figtree.

### Hierarki
- **Headline** (700, 1.5rem, `calc(2 / 1.5)`): judul halaman admin (`text-2xl font-bold`). Sebagian menambah `tracking-tight` (`-0.025em`); banyak yang tidak.
- **Title** (700, 1.25rem, `calc(1.75 / 1.25)`): judul header (`text-xl`) dan judul form lapangan/publik.
- **Body** (400, 0.875rem, `calc(1.25 / 0.875)`): teks UI `text-sm`. Input memakai `text-base` di bawah 48rem dan `md:text-sm` di atasnya.
- **Label** (500, 0.875rem, line-height 1): label formulir.
- **Code** (400, 0.75rem, `calc(1 / 0.75)`, mono): kode wilayah dan sel tabel identifier.

### Aturan
**Aturan Ukuran Kerja.** Halaman admin yang umum berhenti di `text-2xl`. Pengecualian yang sudah ada di kode, bukan pola baru: login `text-3xl` lalu `sm:text-4xl` dengan `font-extrabold`, dan halaman pengguna `text-3xl`.

## Layout

Cangkang di `src/app/layout.tsx` adalah `flex h-screen` dengan `overflow-hidden`. Sidebar hanya `md:flex` (48rem): lebar `w-[80px]` saat ciut (keadaan awal) dan `w-72` (18rem) saat terbuka. Di bawah 48rem sidebar tidak dirender sebagai kolom; `MobileNav` menempel di bawah (`fixed`, `md:hidden`) dan `Header` membuka drawer.

`PageContainer` memusatkan isi: `gap-6` (24px), `px-4` (16px), `py-6` (24px), `pb-24` (96px) agar tidak tertutup bilah bawah, lalu `sm:px-6`, `md:pb-8` (32px), `lg:px-8` (32px). Lebar: data `max-w-screen-2xl` (96rem), form `max-w-3xl` (48rem), atau penuh.

Ritme yang dipakai berulang: 6px (`gap-1.5`), 8px (`gap-2` / `py-2`), 12px (`px-3` / `py-3` nav), 16px (`px-4`), 24px (`p-6` / `gap-6`), 32px (`lg:px-8`).

Breakpoint yang benar-benar dipakai layout, dari tema Tailwind: `sm` 40rem, `md` 48rem, `lg` 64rem, `2xl` 96rem.

### Kedalaman dan bayangan

Kedalaman utama adalah garis 1px plus bayangan kecil, bukan angkat saat interaksi. Hover pada tombol dan nav mengganti warna, bukan shadow. Pengecualian struktural: sidebar memakai `shadow-xl`, item nav aktif dan tombol ciut memakai `shadow-md`.

### Ragam bayangan
- **Pemisah input** (`box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05)`): `shadow-xs` pada input dan tombol outline.
- **Pemisah kartu** (`box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)`): `shadow-sm` pada `Card`.
- **Nav aktif** (`box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`): `shadow-md`.
- **Sidebar** (`box-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)`): `shadow-xl` pada kolom sidebar.

### Aturan
**Aturan Bayangan Diam.** Jangan menumbuhkan shadow pada hover. Bayangan yang ada dipasang pada keadaan diam.

### Bentuk

Radius dasar `--radius: 0.625rem` (10px pada root 16px). `--radius-sm` mengurangi 4px, `--radius-md` mengurangi 2px, `--radius-lg` sama dengan dasar, `--radius-xl` menambah 4px. Tombol, input, dan badge memakai `rounded-md` kecuali badge yang `rounded-full`. Kartu memakai `rounded-xl`. Item nav sidebar, drawer, dan tombol ciut memakai `rounded-full`. Bilah bawah memakai `rounded-xl` pada tautan.

Garis batas 1px memakai `--border` atau, di sidebar, `#34506B`.

## Komponen

### Tombol
- **Bentuk:** `rounded-md` (`calc(0.625rem - 2px)`), tinggi default `h-9` (36px), `px-4 py-2`, `text-sm font-medium`.
- **Utama:** latar `#1F3347`, teks `#FFFFFF`. Hover `bg-primary/90`. Tidak ada shadow.
- **Sekunder:** latar `#5B6B7A`, teks putih. Hover `bg-secondary/80`.
- **Outline:** latar `--background`, garis `--border`, `shadow-xs`. Hover mengisi `#FEBD26` dengan teks `#000000`.
- **Ghost:** transparan; hover sama seperti outline, amber dengan teks hitam. Di sidebar, ghost logout menimpa itu menjadi `hover:bg-destructive/10`.
- **Hover/fokus:** `focus-visible` memakai garis `--ring` dan cincin 3px pada 50% (`ring-ring/50`). Transisi bawaan 150ms `cubic-bezier(0.4, 0, 0.2, 1)`. Disabled: opacity 0.5, tanpa pointer.

### Kartu dan wadah
- **Sudut:** `rounded-xl`.
- **Latar:** `--card` di atas `--background`.
- **Bayangan:** `shadow-sm`, tetap saat hover. Lihat bagian kedalaman pada Layout.
- **Garis:** 1px `--border`.
- **Padding:** `py-6` pada kartu, `px-6` pada header dan isi, `gap-6` antar blok. Judul kartu `font-semibold` tanpa ukuran tetap.

### Input dan field
- **Tampilan:** latar transparan, garis `--input`, `rounded-md`, `h-9`, `px-3 py-1`, `shadow-xs`. Ukuran huruf `text-base`, menjadi `text-sm` mulai 48rem.
- **Fokus:** garis `--ring` dan cincin 3px pada 50%. Tanpa isi warna.
- **Error/disabled:** `aria-invalid` memakai garis destruktif dan cincin `destructive/20` (gelap: `/40`). Disabled opacity 0.5.

### Navigasi
Sidebar desktop (`src/components/layout/Sidebar.tsx`) dan drawer di header memakai pola yang sama. Item adalah pil (`rounded-full`), `px-3 py-3`, `text-base font-medium`. Aktif: `#FEBD26`, teks `#000000`, `shadow-md`. Idle: teks putih 80%. Hover idle: `#FEBD26` dengan teks putih, bukan `#2C4157`. Submenu aktif: `bg-sidebar-primary` dengan teks putih. Header setinggi `h-16` (64px), `bg-background/80` dan `backdrop-blur-md`. `MobileNav` tidak memakai pil amber; tautan aktif hanya `text-primary`.

### Badge
Pil `rounded-full`, `px-2.5 py-0.5` (10px × 2px), `text-xs font-semibold`. Varian default: navy dengan teks putih, hover `bg-primary/80`. Fokus sumber memakai `ring-2` dan offset 2px pada `--ring`.

## Motion

Transisi tombol/input/navigasi memakai pergantian warna/fokus singkat.
Jangan menambah hover-elevate atau shadow-growth. Pengguna lapangan perlu
status sync/offline jelas tanpa animasi dekoratif. Kebijakan reduced-motion
khusus aplikasi belum dipelihara — diisi operator; tw-animate-css bukan bukti
semua alur sudah menghormatinya.

## Aksesibilitas

Target produk WCAG AA minimum. Navigasi keyboard, label input, focus-visible
amber, aria-invalid, serta indikator offline/sync tidak hanya melalui warna.
Target tap enumerator mobile ≥44px; button/input primitive default 36px adalah
kondisi aktual, bukan bukti target lapangan telah terpenuhi. Hover nav idle
amber/teks putih dan state destruktif perlu dicek kontras pada audit tersendiri.
Dokumen ini tidak menyatakan audit AA lulus.

## Anti-referensi

### Pertahankan
- pakai token semantik di `src/app/globals.css` (`bg-primary`, `bg-background`, `text-muted-foreground`, `border-border`), bukan utilitas warna mentah.
- jaga Figtree sebagai satu-satunya huruf UI.
- simpan `#FEBD26` untuk nav aktif, hover nav, cincin fokus, dan tanda kecil.
- biarkan shadow pada keadaan diam; hover hanya mengganti warna.
- sisakan `pb-24` pada konten mobile karena `MobileNav` menutup bagian bawah.

### Hindari
- Jangan mengisi permukaan besar atau tombol default dengan `#FEBD26`.
- Jangan menganggap `#2C4157` (`--sidebar-accent`) sebagai hover nav. Token itu tidak dipakai; hover idle memakai `--sidebar-primary`.
- Jangan menumbuhkan shadow saat hover atau fokus.
- Jangan menambah font display, teks gradien, atau ubin metrik pemasaran. dokumen desain incumbent menolak pola itu.
- Jangan menulis sistem visual kedua di `services/gis`. Paket itu tidak memiliki CSS.

## Catatan pemakaian

Pertahankan karakter formal, tegas, terpercaya dari [PRODUCT](PRODUCT.md).
Amber dijaga jarang (panduan incumbent sekitar 10% permukaan), struktur navy
dan netral untuk membaca data. Jangan menjadikan batas persentase itu klaim
pengukuran tiap layar. Pada lapangan utamakan target tap, kontras dan status
sync; reviewer perlu melihat versi form asal. Jangan mengganti suara prosedural
dengan copy pemasaran, glassmorphism dekoratif atau animasi playful.

Dokumen desain lama tidak disimpan di repo ini. Fakta yang masih berlaku ada di file ini dan PRODUCT.md.
Perbedaan lama tentang font mono label, batas judul mutlak text-2xl dan hover
sidebar diselesaikan mengikuti CSS/komponen aktual; kode tidak diubah.
