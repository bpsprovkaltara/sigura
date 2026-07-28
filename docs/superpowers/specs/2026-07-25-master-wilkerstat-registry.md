# Master Wilkerstat: Registry Terpisah dan Versioned

Tanggal: 2026-07-25
Status: implemented

Menggantikan `2026-07-22-master-wilkerstat-import-design.md` dan
`2026-07-23-atomic-wilkerstat-import-implementation.md`.

## Masalah

Importer lama menerima 7 file sekaligus per kabupaten dan langsung menulis ke
tabel operasional `Area`. Akibatnya: tidak ada registry data mentah yang bisa
ditelusuri, file sumber tidak disimpan, satu kabupaten gagal meninggalkan `Area`
versi DRAFT dalam keadaan separuh terisi, dan `BLOK_SENSUS` dipaksa masuk
`AreaLevel` meski `idbs` BS2010/BS2020 bertabrakan 1588 dari 2780 (57%).

## Bentuk baru

**Registry ≠ snapshot.** Data mentah hidup di `WilkerstatImportBatch` +
`WilkerstatMasterRow`/`WilkerstatPolygonFeature`/`WilkerstatSourceFile`. Tabel
`Area` hanya berisi snapshot operasional PROVINSI→SUB_SLS, dibangun atomik saat
rilis. Blok Sensus tidak pernah masuk `Area`.

**Slot tanpa tabel slot.** Batch "current" untuk `(versi, dataset, scope)` adalah
batch dengan `supersededAt IS NULL`, dijamin partial unique index
`wilkerstat_batch_current_slot`. Reimport = insert batch baru + tandai yang lama,
satu transaksi. Tidak ada kolom pointer yang bisa basi.

**Readiness dihitung, tidak disimpan.** Tidak ada status `READY` maupun slot
`STALE`. `evaluateReadiness()` adalah fungsi murni atas batch aktif; tiap batch
menyimpan fakta (`rowCount`, `codeSetHash`, agregat di `stats`), bukan kesimpulan.
Reimport master yang menggeser kode otomatis membuat cross-check polygon gagal —
tanpa ada flag yang perlu diinvalidasi.

**Urutan impor bebas untuk master.** `msubsls` memuat hierarki lengkap inline
(terverifikasi 2025.2: 484 desa dari `msubsls` identik dengan `mfd`), jadi antar
master tidak ada dependensi data. Satu-satunya penguncian nyata: paket polygon
butuh `MSUBSLS` + `MBS_BS2020` sebagai pembanding set kode.

**File sumber di `bytea`.** Atomik dengan batch-nya, ikut backup DB, rollback
otomatis, tanpa volume persistent. Binary batch yang disupersede di-NULL-kan;
metadata + sha256 tetap. Nama unduhan dibangun sistem, tidak menggemakan nama
unggahan.

## Cross-check (semua eksak pada data 2025.2)

| Cek | Nilai |
|---|---|
| `Σ mfd.jml_subsls` = baris `msubsls` | 3478 |
| `Σ (jml_sls + jml_nonsls)` = kode SLS unik | 3164 |
| `Σ mfd.jml_bs` = baris `mbs_bs2020` | 2909 |
| set desa `msubsls[0:10]` = set `mfd.iddesa` | 484 |
| set kode polygon per layer = set kode master pasangannya | per kabupaten |

`mbs_bs2010` (2780 baris) tidak dibandingkan dengan `jml_bs` — MFD tidak
mendeklarasikan jumlah BS2010. Informasional saja, tidak memblokir rilis.

## Warning vs error

Geometri invalid, kode duplikat, kode di luar Kaltara, panjang kode salah,
`periode` peta tidak sesuai versi, dan cross-check gagal → **menolak**.
Tumpang tindih antar-feature dan desa berkoordinat `0,0` (27 desa pada 2025.2)
→ **warning audit**: itu kekurangan di sumber BPS yang tidak bisa diperbaiki
dari sini, dan menolaknya akan memblokir tiap impor.

## Rilis dan rollback

Rilis: readiness → proyeksi registry ke `WilkerstatAreaStage` → salin geometri
SUB_SLS **di dalam database** dari batch polygon (tidak pernah lewat JavaScript)
→ dissolve SUB_SLS→SLS→DESA→KEC→KAB → simplify → validasi → swap `Area` →
finalisasi PROVINSI → isi `AreaCorrespondence` dari `hirarki_sls` → arsipkan
ACTIVE lama, aktifkan yang baru. Satu transaksi, advisory lock.

Korespondensi hanya menyimpan baris yang benar-benar berubah (2025.2: 19 dari
3478) — "tidak berubah" sudah tersirat dari kode yang sama muncul di kedua
snapshot.

Rollback: snapshot `Area` tiap versi immutable dan tidak pernah dihapus, jadi
mengaktifkan kembali versi ARCHIVED hanya memindahkan status. Snapshot legacy
(`2024.1`, flag `legacy`) dibangun sebelum registry ada dan berhenti di level
SLS, jadi dikecualikan dari syarat SUB_SLS.

## Batas yang diketahui

- Polygon wajib per versi, tanpa carry-forward. `docs/Peta Digital/` baru
  memuat peta 2025_1, jadi versi 2025.2 berhenti di DRAFT sampai BPS merilis
  peta digital 2025_2. Ini keputusan sadar, bukan celah.
- Deteksi *gap* antar-feature tidak diimplementasikan — butuh batas luar
  otoritatif yang tidak tersedia. Yang dideteksi hanya *overlap*.
