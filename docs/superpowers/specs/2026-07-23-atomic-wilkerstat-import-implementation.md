# Implementasi: Import Wilkerstat Atomik

Tanggal: 2026-07-23
Status: superseded oleh `2026-07-25-master-wilkerstat-registry.md` — tidak pernah dirilis.
Importer gabungan per-kabupaten (`POST /wilkerstat/import-kabupaten`) sudah dihapus;
yang bertahan dari sini adalah `wilkerstat-input-limits.ts`, `wilkerstat-lock.ts`, dan
jalur PostGIS `wilkerstat-staging.repository.ts` (kini dipakai sebagai langkah rilis).

## Kontrak Publik

- `POST /wilkerstat/import-kabupaten`
- `GET /versions`
- `GET /wilkerstat/versions/:code/status`
- `POST /wilkerstat/import/:id/activate`

Endpoint legacy `POST /wilkerstat/import` dan bridge korespondensi telah
dihapus. Payload import per kabupaten tetap memakai field:
`slsGeojson`, `bs2020Geojson`, `mfd`, `msls`, dan `mbs2020`.
`bs2010Geojson` serta `mbs2010` opsional, tetapi wajib hadir sebagai pasangan.
Kode BS2010 disimpan dengan suffix `-2010` dan `attrs.base = "sp2010"`.
Upload dibatasi 20MB per file, maksimal tujuh file/sembilan multipart part,
dan 80MB total. Parser menerapkan batas yang sama untuk pemanggilan non-HTTP,
maksimal 20.000 feature GeoJSON, 50.000 baris spreadsheet, satu juta posisi
koordinat per file, serta preflight ukuran ekspansi arsip XLSX.

## Struktur Modul

- `WilkerstatImportParser` memvalidasi dan memproyeksikan semua file di memori.
- `WilkerstatImportService` mengorkestrasi parser dan repository.
- `WilkerstatStagingRepository` memiliki seluruh write path import.
- `WilkerstatVersionService` memiliki list, status kelengkapan, dan aktivasi.
- `WilkerstatController` hanya menangani kontrak HTTP dan multipart boundary.

Parser menolak JSON/XLSX kosong atau rusak, kode dengan panjang/prefix salah,
feature tanpa geometri polygon valid, serta kode leaf duplikat. Kode blok sensus
mendukung empat karakter akhir alfanumerik sesuai data BPS. Workbook
full-provinsi difilter ke `kabCode`.

Sebelum transaksi, parser mewajibkan MFD provinsi yang mencakup kelima
kabupaten dan kesetaraan set kode:

- parent SLS dan DESA dari `slsGeojson` harus sama dengan `msls` dan `mfd`;
- blok sensus 2020 harus sama dengan `mbs2020`;
- blok sensus 2010 opsional harus sama dengan `mbs2010`;
- `jml_sls + jml_nonsls` dan `jml_bs` pada MFD harus cocok jika nilainya tersedia.

Suffix alfabet blok sensus (`B`, `P`, atau `K`) dapat berbeda antara master dan
GeoJSON. Parser mencocokkannya dengan stem numerik hanya jika stem tersebut unik,
lalu mempertahankan kode GeoJSON sebagai kode spasial.

Jumlah area per level disimpan sebagai `snapshotManifest` pada attrs KABUPATEN.
Aktivasi membandingkan jumlah live dengan manifest secara exact. Snapshot yang
tidak sesuai anchor MFD atau kehilangan sebagian area setelah import tidak dapat
menjadi ACTIVE.

## Transaksi Import

Parsing selesai sebelum transaksi database dibuka. Write path memakai satu
interactive transaction Prisma dengan timeout 15 menit:

1. Ambil global transaction advisory lock
   `hashtext('sigura:wilkerstat-import')` secara non-blocking.
2. Buat atau ambil versi DRAFT.
3. Tulis semua row ke `WilkerstatAreaStage`.
4. Tulis dan validasi geometri leaf.
5. Dissolve parent langsung dari SUB_SLS.
6. Buat `geom_simplified` dan validasi hasil.
7. Hapus area live dengan prefix kabupaten target.
8. Salin stage ke `Area`, upsert metadata provinsi, lalu hapus stage.
9. Commit.

Karena delete dan insert berada di transaksi yang sama, reader tetap melihat
snapshot lama sampai commit. Error apa pun setelah delete tetap me-rollback
snapshot lama.

Unique key `Area` adalah `(versionId, level, code)`, sehingga kode yang sama
pada level SLS dan BLOK_SENSUS sah. Stage memakai unique key
`(importId, level, code)`.

## Aktivasi Versi

Aktivasi memakai advisory lock yang sama dengan import:

- lock sedang dipakai menghasilkan HTTP 409;
- ACTIVE idempotent;
- DRAFT dan ARCHIVED dapat diaktifkan jika lima kabupaten memiliki seluruh level
  KABUPATEN sampai BLOK_SENSUS, jumlah area sesuai `snapshotManifest`, serta
  geometri penuh dan simplified yang valid;
- aktivasi ARCHIVED menjadi mekanisme rollback;
- finalisasi geometri PROVINSI dan perubahan status versi berada dalam satu
  transaksi.

## Development Lokal

Development dan test memakai service lokal, bukan Docker. Dockerfile dan
entrypoint tetap dipelihara untuk deployment.

Prasyarat lokal:

- `DATABASE_URL` mengarah ke PostgreSQL lokal dengan PostGIS;
- user database dapat membuat database test lokal.

Perintah:

```bash
cd services/gis
bun run typecheck
bun run test:integration:setup
bun run test
bun run test:coverage
```

Setup integration membuat database terpisah `sigura_wilkerstat_test` bila
`TEST_DATABASE_URL` tidak diberikan. Database development tidak dipakai untuk
fixture. Setup juga membuat `sigura_wilkerstat_migration_test`, membangun schema
pra-perubahan, lalu menjalankan migrasi atomik dua kali untuk memverifikasi
upgrade dan idempotensi. Kedua database wajib berada pada PostgreSQL lokal dan
nama `TEST_DATABASE_URL` eksplisit wajib berakhiran `_test`.

## Verifikasi

Suite mencakup:

- parser/projector dan input invalid;
- stage, dissolve, simplify, serta atomic swap pada PostGIS nyata;
- rollback setelah delete;
- snapshot lama terlihat selama transaksi belum commit;
- global advisory lock;
- kode yang sama lintas level;
- kesetaraan kode lintas-file, jumlah hierarchy MFD, dan kode BS alfanumerik;
- batas feature, ukuran buffer, ekspansi arsip XLSX, dan HTTP 413;
- validitas geometri penuh dan simplified, termasuk provinsi sebelum ACTIVE;
- aktivasi idempotent dan rollback ARCHIVED;
- HTTP 400/404/409, kompatibilitas multipart, dan endpoint legacy 404;
- coverage minimum 80% per file pada modul Wilkerstat.

Validasi terhadap paket nyata 2025.1 menerima Malinau, Bulungan, Tana Tidung,
dan Nunukan. Paket Tarakan ditolak karena `mbs2020` memuat
`6571030001007B` tanpa pasangan geometri; sumber tersebut harus direkonsiliasi
sebelum versi 2025.1 dapat diaktifkan.
