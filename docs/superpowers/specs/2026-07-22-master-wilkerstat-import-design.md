# Spec: Import Master Wilkerstat Kaltara 2025.1

Tanggal: 2026-07-22
Status: superseded oleh `2026-07-25-master-wilkerstat-registry.md`

## Tujuan

Mengintegrasikan dump master Wilkerstat BPS Provinsi Kalimantan Utara (kode 65,
semester 2025.1) ke modul master wilayah versioned SIGURA: hierarki
Prov→Kab→Kec→Desa→SLS→SUB_SLS dengan geometri penuh, plus level BLOK_SENSUS
(base SP2020), sebagai fondasi cascade wilayah di form, dropdown, peta tematik,
dan deteksi SLS dari GPS.

## Keputusan terkunci

| Keputusan | Nilai |
|---|---|
| Cakupan | Full provinsi 6500 (5 kab, 484 desa, 3.157 SLS) |
| Versi yang dibangun | Hanya `2025.1` (snapshot penuh geom+atribut); `2025.2` + korespondensi = iterasi berikutnya |
| Level leaf | `SUB_SLS` (idsubsls 16-digit) dari geojson |
| Blok Sensus | Satu level `BLOK_SENSUS`, **hanya base SP2020**. BS2010 di-skip (57% idbs tabrakan dgn BS2020, tanpa geom, tanpa konsumen — YAGNI). Kode BS = idbs raw. `attrs.base='sp2020'` tetap ditulis sebagai diskriminator masa depan |
| Importer | Endpoint di `services/gis` + UI minimal di halaman admin wilkerstat |
| Payload `/api/areas` | SUB_SLS ikut terkirim; BLOK_SENSUS difilter keluar |

## Sumber data (semua 2025_1, full provinsi)

| Sumber | Isi | Peran |
|---|---|---|
| `docs/2025_1/6500/Master/mfd_25_1_65.xlsx` | Desa (iddesa 10), nama prov/kab/kec/desa, klas, status, lat/long, jml_subsls/sls/nonsls/bs | Daftar & atribut otoritatif Prov→Desa |
| `docs/2025_1/6500/Master/msls_25_1_65.xlsx` | SLS (idsls 14), nmsls, nama_ketua, jenis (SLS/NONSLS), jumlah_kk/bstt/dominan | Daftar & atribut otoritatif SLS-14 |
| `docs/2025_1/6500/Master/mbs_bs2020_25_1_65.xlsx` | BS (idbs 14), j_keluarga, bsbtt, bskeko, dominan, tingkat — 2.909 baris | Atribut BLOK_SENSUS |
| `docs/Peta Digital/SLS…/2025_1 <Kab>.geojson` (5 file, ±11MB) | MultiPolygon + idsls(14), idsubsls(16), kdsubsls, luas/muatan/kk, nama hierarki | Geometri leaf SUB_SLS |
| `docs/Peta Digital/Blok Sensus 2020/Final_BS_2025_1_65xx_sp2020.geojson` (5 file, ±10MB) | MultiPolygon + idbs(14), kk/bstt/muatan | Geometri BLOK_SENSUS |

Tidak dipakai iterasi ini: `mbs_bs2010_25_1_65.xlsx`, `docs/6500` (2025.2),
`hirarki_*`, `Rekap/*`.

Catatan struktur: geojson 2025_1 sudah memuat idsubsls-16 walau master xlsx
2025_1 berhenti di SLS-14 — leaf SUB_SLS dibangun dari geojson.

## Model versioning (dipakai apa adanya, schema sudah pas)

1. Satu `WilkerstatVersion` = satu snapshot semester, immutable. Re-import hanya
   saat DRAFT (wipe & replace); versi teraktivasi tak pernah dimutasi.
2. Versi lama ARCHIVED, tidak dihapus — submission yang mem-pin
   `answerWilkerstatVersionCode` tetap valid.
3. Perpindahan antar-versi via `AreaCorrespondence` — iterasi 2025.2.
4. Geometri per-versi; carry-forward saat 2025.2 — iterasi berikutnya.

## Desain

### §1 Schema & config

- `prisma/schema.prisma`: enum `AreaLevel` += `BLOK_SENSUS` (additive, aman
  `db push`). `SUB_SLS` sudah ada. Jalankan `bun run db:push` +
  `bun run setup:postgis`.
- `services/gis/src/wilkerstat/levels.ts`:
  - `LEVEL_CODE_LENGTH` jadi `Record<AreaLevel, number>` penuh (hapus
    `Exclude`): += `SUB_SLS: 16`, `BLOK_SENSUS: 14`.
  - `SIMPLIFY_TOLERANCE` += `SUB_SLS: 0.0001`, `BLOK_SENSUS: 0.0001`.
  - Konstanta BARU `MASTER_PARENT_LEVELS = [{ level: "SLS", codeLen: 14,
    parentLen: 10, nameProp: "nmsls" }, ...PARENT_LEVELS]`.
    `PARENT_LEVELS` lama TIDAK diubah — `import()` lama (leaf SLS) memakainya;
    menambah SLS ke sana membuat import lama men-dissolve SLS dari dirinya
    sendiri.

### §2 `importMaster()` di `wilkerstat.service.ts`

Input: `code` (format `2025.1`) + buffer
`{ slsGeojson: Buffer[], bsGeojson: Buffer[], mfd, msls, mbs2020: Buffer }`.
Parse xlsx via `XLSX.read` + `sheet_to_json` (pola `thematic.service.ts`;
`xlsx@0.18.5` sudah terpasang).

Alur:

1. **`ensureDraftVersion()`** — ekstrak blok wipe-DRAFT idempotent dari
   `import()` jadi private method, dipakai kedua importer. Validasi kode versi
   sama (`tahun.semester`).
2. **Leaf SUB_SLS**: gabung fitur 5 geojson SLS, filter `idsubsls` 16-digit +
   geometri non-null. Insert Area (`level: "SUB_SLS"`, `code: idsubsls`,
   `parentCode: idsubsls.slice(0,14)`, `name: nmsls`, attrs
   `{luas, muatan, kk, kdsubsls}`). Tulis geom batch via
   `ST_GeomFromGeoJSON` (reuse pola step-2 importer lama).
3. **Parent SLS→PROV**: row parent dibuat dari **union(kode master xlsx, kode
   turunan leaf)** — bukan leaf saja: DESA/KEC/KAB/PROV dari `mfd` (484 desa
   dijamin lengkap walau ada desa tanpa poligon), SLS dari `msls` (3.157,
   termasuk jenis NONSLS). Nama: xlsx otoritatif (SLS←`msls.nmsls`,
   DESA/KEC/KAB/PROV←`mfd`), fallback properti geojson. Dissolve geom via
   `MASTER_PARENT_LEVELS` dari `level='SUB_SLS'` (reuse SQL `ST_Union` step-3
   lama, ganti level sumber). Kode tanpa leaf → geom NULL, sah.
4. **Attrs merge**: SLS ← `msls` (jenis, nama_ketua, jumlah_kk, bstt, dominan);
   DESA ← `mfd` (klas, status_desa, status_pem, lat, long, jml_*). Update batch
   join by code.
5. **BLOK_SENSUS**: fitur 5 geojson BS (`code: idbs` 14-digit,
   `parentCode: idbs.slice(0,10)` → Desa, `name: idbs` — BS tidak bernama),
   attrs properti geojson (kk, bstt, muatan) + merge `mbs2020` xlsx
   (j_keluarga, bsbtt, bskeko, dominan, tingkat) + `attrs.base: 'sp2020'`.
   Tulis geom batch. **TANPA dissolve ke Desa** — cabang paralel, geom Desa
   hanya dari SUB_SLS.
6. **`geom_simplified`** semua level yang terisi, termasuk SUB_SLS &
   BLOK_SENSUS (reuse step-4 lama).
7. Return `areaCounts` per level. Aktivasi tetap via `activate()` existing
   (manual, terpisah).

### §3 Endpoint + UI minimal

- `POST /wilkerstat/import-master` di `wilkerstat.controller.ts`: guard sama
  dengan `import()` existing, `FileFieldsInterceptor` memory storage, field:
  `slsGeojson[]`, `bsGeojson[]`, `mfd`, `msls`, `mbs2020`; body `code`. Limit
  ukuran file ±50MB (total upload ±21MB geojson + xlsx).
- Cek limit body proxy Next→gis (`src/proxy.ts`); naikkan bila menolak 21MB.
- UI: halaman admin wilkerstat existing dapat mode kedua "Import Master":
  input multi-file (geojson SLS multiple, geojson BS multiple, 3 xlsx), field
  kode versi, submit via proxy `/api/gis`, tampilkan `areaCounts` hasil.
  Tombol aktivasi existing dipakai apa adanya. Tidak ada progress bar /
  streaming — satu request, satu respons.

### §4 Frontend touches

- `src/app/api/areas/route.ts`: filter `level != BLOK_SENSUS` (SUB_SLS ikut
  payload, keputusan user; payload naik ±4k → ±11k baris, masih ditelan
  sessionStorage/Dexie).
- `src/lib/gis-client.ts`: `DRILL_LEVELS` += `"SUB_SLS"` — peta tematik drill
  sampai subSLS. Union `AreaLevel` frontend TIDAK ditambah `BLOK_SENSUS`
  (belum ada konsumen peta BS; `LEVEL_LABEL` di ThematicMap exhaustive atas
  union itu dan sudah punya `SUB_SLS`).
- `src/modules/spatial/detect-area.ts` TIDAK diubah — query `level='SLS'`
  tetap jalan karena SLS punya geom hasil dissolve.

## Batasan & non-goals

- BS2010 tidak diimpor. Bila kelak dibutuhkan: semua kode BS2010 diberi
  suffiks konsisten (bukan "suffiks bila tabrakan") karena overlap idbs
  2010∩2020 = 1.588 kode (57%).
- Versi 2025.2, `AreaCorrespondence` (dari `hirarki_*`), dan `Rekap/*`
  ditunda ke iterasi berikutnya; sumber sudah tersedia di `docs/6500`.
- Tidak ada perubahan pada importer GeoJSON tunggal existing (`import()`)
  selain ekstraksi `ensureDraftVersion()`.

## Verifikasi (end-to-end)

1. `bun run db:push && bun run setup:postgis` — enum & kolom geom siap.
2. Import master `2025.1` via endpoint (UI atau curl), lalu `activate`.
3. Assert `areaCounts`: PROVINSI 1, KABUPATEN 5, KECAMATAN sesuai mfd,
   DESA 484, SLS 3.157, SUB_SLS = Σ fitur geojson SLS, BLOK_SENSUS ≈ 2.909.
4. Dissolve sanity: `ST_Area(DESA) ≈ Σ ST_Area(SUB_SLS anak)` (pola
   `scripts/test-wilkerstat-import.ts`).
5. `GET /api/areas` → tanpa baris BLOK_SENSUS; 484 DESA bernama benar; drill
   parentCode bekerja.
6. `GET /areas/geojson?version=2025.1&level=KABUPATEN` → 5 polygon.
7. Peta tematik render Kaltara; drill PROV→…→SUB_SLS.
8. `detectArea(lat,lng)` titik dalam SLS Kaltara → hit benar (pola
   `scripts/test-detect-area.ts`).
9. `bun test`, `bun run lint`, `bunx tsc --noEmit` hijau.
