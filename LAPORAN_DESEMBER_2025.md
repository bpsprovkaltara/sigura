# LAPORAN PENGEMBANGAN APLIKASI SIGURA

## Periode: Desember 2025

---

## RINGKASAN EKSEKUTIF

**SIGURA (Sistem Geotagging Usaha)** adalah aplikasi web untuk pendataan lokasi usaha di Kalimantan Utara. Selama bulan Desember 2025, aplikasi ini dikembangkan dari nol hingga siap digunakan di lapangan.

| Metrik                 | Jumlah         |
| ---------------------- | -------------- |
| Total Pembaruan Kode   | 43 kali        |
| File yang Dikembangkan | 416 file       |
| Hari Kerja Aktif       | 15 hari        |
| Status Akhir           | Siap Produksi  |

---

## ANALISIS KEBUTUHAN

### Latar Belakang

Kegiatan pendataan usaha di wilayah Kalimantan Utara menghadapi tantangan utama berupa **keterbatasan koneksi internet** di banyak lokasi. Enumerator sering bekerja di daerah terpencil dimana sinyal internet tidak stabil atau bahkan tidak tersedia.

### Kebutuhan Utama

| No | Kebutuhan | Prioritas | Solusi |
|----|-----------|-----------|--------|
| 1 | Pendataan tanpa internet | Tinggi | Penyimpanan lokal di perangkat (offline-first) |
| 2 | Pencatatan lokasi GPS | Tinggi | Integrasi GPS dengan deteksi otomatis kode wilayah |
| 3 | Dokumentasi foto usaha | Tinggi | Kamera langsung dari aplikasi |
| 4 | Sinkronisasi saat online | Tinggi | Upload otomatis ketika koneksi tersedia |
| 5 | Klasifikasi standar | Sedang | Menggunakan KBLI 2025 dari BPS |
| 6 | Manajemen pengguna | Sedang | Sistem login dengan 3 level akses |
| 7 | Visualisasi peta | Sedang | Peta interaktif dengan batas wilayah SLS |

### Pengguna Sistem

```
┌─────────────────────────────────────────────────────────────────┐
│                        PENGGUNA SIGURA                          │
├─────────────────┬─────────────────────┬─────────────────────────┤
│   ADMIN         │   SUPERVISOR        │   ENUMERATOR            │
├─────────────────┼─────────────────────┼─────────────────────────┤
│ • Kelola user   │ • Lihat laporan     │ • Input data usaha      │
│ • Lihat semua   │ • Monitor progress  │ • Ambil foto & lokasi   │
│   data          │ • Validasi data     │ • Sinkronisasi data     │
│ • Ekspor data   │                     │                         │
└─────────────────┴─────────────────────┴─────────────────────────┘
```

---

## DIAGRAM DATABASE

### Struktur Tabel Utama

Aplikasi menggunakan **2 sistem penyimpanan** yang bekerja bersama:

```
┌──────────────────────────────────────────────────────────────────────────┐
│                         ARSITEKTUR PENYIMPANAN                           │
├────────────────────────────────┬─────────────────────────────────────────┤
│      PENYIMPANAN LOKAL         │         PENYIMPANAN SERVER              │
│        (IndexedDB)             │           (PostgreSQL)                  │
├────────────────────────────────┼─────────────────────────────────────────┤
│  Di perangkat enumerator       │  Di server pusat                        │
│  Untuk mode offline            │  Untuk penyimpanan permanen             │
│  Data sementara                │  Data tervalidasi                       │
└────────────────────────────────┴─────────────────────────────────────────┘
```

### Tabel: User (Pengguna)

| Kolom     | Keterangan                        |
|-----------|-----------------------------------|
| id        | Identitas unik pengguna           |
| name      | Nama lengkap                      |
| email     | Alamat email (untuk login)        |
| password  | Kata sandi (terenkripsi)          |
| role      | Peran: ADMIN/SUPERVISOR/ENUMERATOR|
| phone     | Nomor telepon                     |
| nip       | Nomor Induk Pegawai               |
| isActive  | Status aktif/nonaktif             |

### Tabel: Business (Usaha)

| Kolom            | Keterangan                              |
|------------------|-----------------------------------------|
| id               | Identitas unik usaha                    |
| name             | Nama usaha                              |
| commercialName   | Nama komersial/merek dagang             |
| ownerName        | Nama pemilik usaha                      |
| address          | Alamat lengkap                          |
| phone            | Nomor telepon usaha                     |
| whatsapp         | Nomor WhatsApp                          |
| email            | Email usaha                             |
| website          | Website usaha                           |
| category         | Kategori KBLI (A sampai U)              |
| kbli             | Kode KBLI 5 digit                       |
| businessActivity | Deskripsi kegiatan usaha                |
| yearEstablished  | Tahun usaha berdiri                     |
| products         | Produk/jasa utama                       |
| nib              | Nomor Induk Berusaha                    |
| status           | Status: ACTIVE/INACTIVE/CLOSED          |
| latitude         | Koordinat lintang (GPS)                 |
| longitude        | Koordinat bujur (GPS)                   |
| accuracy         | Akurasi GPS (dalam meter)               |
| photoUrl         | Link foto usaha                         |
| slsCode          | Kode wilayah SLS                        |

### Tabel: SLS Boundary (Batas Wilayah)

| Kolom     | Keterangan                        |
|-----------|-----------------------------------|
| id        | Identitas unik                    |
| slsCode   | Kode SLS                          |
| slsName   | Nama SLS                          |
| desa      | Nama desa/kelurahan               |
| kecamatan | Nama kecamatan                    |
| kabupaten | Nama kabupaten/kota               |
| provinsi  | Nama provinsi                     |
| geojson   | Data peta batas wilayah           |

### Relasi Antar Tabel

```
┌─────────────┐         ┌─────────────┐         ┌─────────────┐
│    USER     │         │  BUSINESS   │         │ SLS BOUNDARY│
├─────────────┤         ├─────────────┤         ├─────────────┤
│ id          │◄───────┐│ id          │         │ id          │
│ name        │        ││ name        │         │ slsCode     │◄────┐
│ email       │        ││ ownerName   │         │ slsName     │     │
│ role        │        ││ address     │         │ desa        │     │
│ ...         │        ││ latitude    │         │ kecamatan   │     │
└─────────────┘        ││ longitude   │         │ geojson     │     │
                       ││ userId ─────┘         └─────────────┘     │
                       ││ slsCode ──────────────────────────────────┘
                       │└─────────────┘
                       │
              Satu user dapat memiliki
                banyak data usaha
```

---

## DIAGRAM ALUR SISTEM

### Alur Pendataan Usaha (Offline-First)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      ALUR PENDATAAN USAHA                               │
└─────────────────────────────────────────────────────────────────────────┘

    ┌─────────────┐
    │   MULAI    │
    └──────┬──────┘
           │
           ▼
    ┌─────────────┐
    │   LOGIN     │
    └──────┬──────┘
           │
           ▼
    ┌─────────────┐     Tidak      ┌─────────────────────┐
    │ Ada Koneksi?├───────────────►│ Buka Peta (Offline) │
    └──────┬──────┘                └──────────┬──────────┘
           │ Ya                               │
           ▼                                  │
    ┌─────────────────────┐                   │
    │ Sinkronisasi Data   │                   │
    │ dari Server         │                   │
    └──────────┬──────────┘                   │
               │                              │
               ▼                              ▼
        ┌─────────────────────────────────────────┐
        │         PETA INTERAKTIF                 │
        │   (Tampilkan lokasi usaha & batas SLS)  │
        └────────────────────┬────────────────────┘
                             │
                             ▼
                  ┌─────────────────────┐
                  │ Klik "Tambah Usaha" │
                  └──────────┬──────────┘
                             │
                             ▼
                  ┌─────────────────────┐
                  │ Deteksi Lokasi GPS  │
                  │ (Otomatis)          │
                  └──────────┬──────────┘
                             │
                             ▼
                  ┌─────────────────────┐
                  │ Ambil Foto Usaha    │
                  │ (Dari Kamera)       │
                  └──────────┬──────────┘
                             │
                             ▼
                  ┌─────────────────────┐
                  │ Isi Formulir Data   │
                  │ Usaha               │
                  └──────────┬──────────┘
                             │
                             ▼
                  ┌─────────────────────┐
                  │ Simpan ke Lokal     │
                  │ (IndexedDB)         │
                  └──────────┬──────────┘
                             │
                             ▼
                  ┌─────────────────────┐
                  │ Tandai: Belum       │
                  │ Tersinkronisasi     │
                  └──────────┬──────────┘
                             │
                             ▼
                      ┌─────────────┐
                      │   SELESAI   │
                      └─────────────┘
```

### Alur Sinkronisasi Data

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      ALUR SINKRONISASI                                  │
└─────────────────────────────────────────────────────────────────────────┘

    ┌──────────────────────┐
    │ Koneksi Internet     │
    │ Tersedia             │
    └───────────┬──────────┘
                │
                ▼
    ┌──────────────────────┐
    │ Cek Data yang Belum  │
    │ Tersinkronisasi      │
    └───────────┬──────────┘
                │
                ▼
    ┌──────────────────────┐     Tidak Ada    ┌─────────────┐
    │ Ada Data Pending?    ├─────────────────►│   SELESAI   │
    └───────────┬──────────┘                  └─────────────┘
                │ Ada
                ▼
    ┌──────────────────────┐
    │ Untuk Setiap Data:   │
    └───────────┬──────────┘
                │
                ▼
    ┌──────────────────────┐
    │ 1. Upload Foto ke    │
    │    Server            │
    └───────────┬──────────┘
                │
                ▼
    ┌──────────────────────┐
    │ 2. Kirim Data Usaha  │
    │    ke Server         │
    └───────────┬──────────┘
                │
                ▼
    ┌──────────────────────┐
    │ 3. Tandai: Sudah     │
    │    Tersinkronisasi   │
    └───────────┬──────────┘
                │
                ▼
    ┌──────────────────────┐
    │ 4. Hapus Foto Lokal  │
    │    (Hemat Memori)    │
    └───────────┬──────────┘
                │
                ▼
         ┌─────────────┐
         │   SELESAI   │
         └─────────────┘
```

### Alur Kategori KBLI 2025

```
┌─────────────────────────────────────────────────────────────────────────┐
│                   KATEGORI KBLI 2025 (21 KATEGORI)                      │
├──────┬──────────────────────────────────────────────────────────────────┤
│ Kode │ Kategori                                                         │
├──────┼──────────────────────────────────────────────────────────────────┤
│  A   │ Pertanian, Kehutanan dan Perikanan                               │
│  B   │ Pertambangan dan Penggalian                                      │
│  C   │ Industri Pengolahan                                              │
│  D   │ Pengadaan Listrik, Gas, Uap/Air Panas dan Udara Dingin           │
│  E   │ Treatment Air, Air Limbah, Sampah dan Remediasi                  │
│  F   │ Konstruksi                                                       │
│  G   │ Perdagangan Besar dan Eceran; Reparasi Mobil dan Motor           │
│  H   │ Pengangkutan dan Pergudangan                                     │
│  I   │ Penyediaan Akomodasi dan Makan Minum                             │
│  J   │ Informasi dan Komunikasi                                         │
│  K   │ Aktivitas Keuangan dan Asuransi                                  │
│  L   │ Real Estat                                                       │
│  M   │ Aktivitas Profesional, Ilmiah dan Teknis                         │
│  N   │ Aktivitas Penyewaan, Ketenagakerjaan, Agen Perjalanan            │
│  O   │ Administrasi Pemerintahan dan Jaminan Sosial                     │
│  P   │ Pendidikan                                                       │
│  Q   │ Aktivitas Kesehatan dan Sosial                                   │
│  R   │ Kesenian, Hiburan dan Rekreasi                                   │
│  S   │ Aktivitas Jasa Lainnya                                           │
│  T   │ Aktivitas Rumah Tangga                                           │
│  U   │ Aktivitas Badan Internasional                                    │
└──────┴──────────────────────────────────────────────────────────────────┘
```

---

## TIMELINE PENGEMBANGAN

### Minggu 1 (2-9 Desember): Fondasi Aplikasi

- Inisialisasi proyek dan struktur dasar aplikasi
- Membangun fungsi-fungsi inti aplikasi
- Menyiapkan komponen visual dasar

### Minggu 2 (10-16 Desember): Fitur Utama

- Menambahkan fitur manajemen data usaha (tambah, edit, hapus)
- Membuat tampilan peta interaktif untuk melihat lokasi usaha
- Implementasi navigasi yang responsif untuk ponsel
- Menambahkan fitur upload foto usaha
- Membuat daftar usaha dengan fitur pencarian dan halaman
- Menambahkan informasi tahun berdiri usaha
- Menyiapkan sistem Docker untuk pemasangan di server

### Minggu 3 (22-24 Desember): Penyempurnaan

- Mempercantik tampilan login dan branding aplikasi
- Menambahkan notifikasi yang lebih informatif ke pengguna
- Memperbaiki sinkronisasi data offline-online
- Memperbarui kategori usaha sesuai standar KBLI 2025
- Mengatur hak akses berdasarkan peran pengguna (Admin, Enumerator, Supervisor)
- Menambahkan fitur ambil foto langsung dari peta

### Minggu 4 (27-29 Desember): Finalisasi & Deployment

- Penyempurnaan struktur kode untuk kemudahan pemeliharaan
- Memperbarui sistem kategori usaha menggunakan standar nasional
- Memperbaiki manajemen pengguna dan fitur logout
- Membuat dokumentasi lengkap untuk pemasangan di server
- Membuat skrip otomatis untuk troubleshooting masalah
- Membuat panduan pemulihan jika terjadi error

---

## FITUR UTAMA YANG BERHASIL DIKEMBANGKAN

### 1. Pendataan Usaha Secara Offline

Enumerator dapat mengumpulkan data usaha di lapangan tanpa koneksi internet. Data akan tersimpan di perangkat dan otomatis dikirim ke server saat koneksi tersedia.

### 2. Peta Interaktif

- Menampilkan lokasi usaha dalam bentuk pin di peta
- Dapat melihat batas wilayah SLS (Satuan Lingkungan Setempat)
- Deteksi lokasi otomatis menggunakan GPS

### 3. Pengambilan Foto Usaha

- Langsung dari kamera ponsel
- Foto tersimpan lokal saat offline
- Otomatis terunggah saat online

### 4. Manajemen Pengguna

- Sistem login yang aman
- 3 level akses: Admin, Supervisor, Enumerator
- Setiap peran memiliki menu yang sesuai

### 5. Kategori Usaha Standar

Menggunakan klasifikasi **KBLI 2025** (Klasifikasi Baku Lapangan Usaha Indonesia) yang merupakan standar resmi dari BPS.

### 6. Siap Deploy ke Server

- Dokumentasi pemasangan lengkap
- Skrip otomatis untuk deployment
- Panduan troubleshooting jika ada masalah
- Sistem rollback jika perlu kembali ke versi sebelumnya

---

## PENCAPAIAN TEKNIS

| Aspek                             | Status  |
| --------------------------------- | ------- |
| Aplikasi dapat berjalan offline   | Selesai |
| Sinkronisasi data otomatis        | Selesai |
| Tampilan responsif (HP & Desktop) | Selesai |
| Sistem keamanan login             | Selesai |
| Integrasi peta digital            | Selesai |
| Upload foto                       | Selesai |
| Siap produksi dengan Docker       | Selesai |
| Dokumentasi deployment            | Selesai |

---

## KENDALA YANG DIHADAPI

### 1. Kendala Teknis

| Kendala | Dampak | Solusi |
|---------|--------|--------|
| Kompatibilitas OpenSSL di Docker | Aplikasi gagal berjalan di container | Menambahkan paket OpenSSL yang sesuai dan konfigurasi Prisma binary targets |
| Ukuran foto yang besar | Penyimpanan lokal cepat penuh | Implementasi pembersihan foto lokal setelah sinkronisasi berhasil |
| Akurasi GPS di dalam ruangan | Koordinat kurang presisi | Menambahkan field akurasi GPS agar bisa divalidasi |
| Koneksi database tidak stabil | Error saat sinkronisasi | Membuat skrip diagnostik dan auto-fix untuk masalah koneksi |

### 2. Kendala Non-Teknis

| Kendala | Dampak | Solusi |
|---------|--------|--------|
| Perubahan standar KBLI | Perlu update kategori usaha | Migrasi dari kategori lama ke KBLI 2025 |
| Kebutuhan field yang berubah | Perlu penyesuaian formulir | Membuat field opsional untuk fleksibilitas |
| Waktu pengembangan terbatas | Fokus pada fitur prioritas | Menggunakan pendekatan MVP (Minimum Viable Product) |

---

## RENCANA PENGEMBANGAN LEBIH LANJUT

### Fase 1: Penyempurnaan (Januari 2026)

| Prioritas | Fitur | Keterangan |
|-----------|-------|------------|
| Tinggi | Ekspor Data | Kemampuan mengekspor data ke Excel/CSV |
| Tinggi | Laporan Dashboard | Dashboard visual untuk monitoring progress pendataan |
| Sedang | Validasi Data | Fitur validasi oleh Supervisor sebelum data final |

### Fase 2: Peningkatan (Februari 2026)

| Prioritas | Fitur | Keterangan |
|-----------|-------|------------|
| Sedang | Pencarian Lanjutan | Filter berdasarkan kategori, wilayah, status |
| Sedang | Riwayat Perubahan | Audit trail untuk setiap perubahan data |
| Rendah | Notifikasi Push | Pemberitahuan untuk enumerator |

### Fase 3: Skalabilitas (Maret 2026)

| Prioritas | Fitur | Keterangan |
|-----------|-------|------------|
| Sedang | Multi-Wilayah | Dukungan untuk provinsi lain |
| Rendah | Integrasi API | API untuk integrasi dengan sistem lain |
| Rendah | Aplikasi Mobile Native | Versi Android/iOS untuk performa lebih baik |

### Roadmap Visual

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         ROADMAP PENGEMBANGAN                            │
└─────────────────────────────────────────────────────────────────────────┘

  Des 2025          Jan 2026          Feb 2026          Mar 2026
     │                 │                 │                 │
     ▼                 ▼                 ▼                 ▼
┌─────────┐      ┌─────────┐      ┌─────────┐      ┌─────────┐
│  MVP    │ ───► │  FASE 1 │ ───► │  FASE 2 │ ───► │  FASE 3 │
│ Selesai │      │         │      │         │      │         │
├─────────┤      ├─────────┤      ├─────────┤      ├─────────┤
│• Offline│      │• Ekspor │      │• Filter │      │• Multi  │
│• Peta   │      │• Dashboard      │• Audit  │      │  Wilayah│
│• Foto   │      │• Validasi       │• Notif  │      │• API    │
│• Sync   │      │         │      │         │      │• Mobile │
└─────────┘      └─────────┘      └─────────┘      └─────────┘
     │
     │
  ◄──┴── POSISI SAAT INI
```

---

## STATUS AKHIR BULAN

**Aplikasi SIGURA telah selesai dikembangkan dan siap untuk:**

1. Digunakan oleh tim enumerator di lapangan
2. Dipasang (deploy) di server produksi
3. Dilakukan pelatihan kepada pengguna

---

## CATATAN TAMBAHAN

- Total **43 kali update** menunjukkan pengembangan yang konsisten dan iteratif
- Pengembangan dilakukan dalam **15 hari kerja aktif** selama bulan Desember
- Fokus utama adalah memastikan aplikasi dapat digunakan dalam kondisi **koneksi internet terbatas**
- Semua fitur telah disesuaikan dengan kebutuhan pendataan usaha di wilayah Kalimantan Utara

---

*Laporan ini dibuat untuk mendokumentasikan progres pengembangan aplikasi SIGURA selama periode Desember 2025.*
