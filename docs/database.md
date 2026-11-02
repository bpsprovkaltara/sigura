# Database SIGURA

## Overview

PostgreSQL dengan PostGIS dan Prisma/client 5.22.0. Compose memakai `imresamu/postgis:16-3.5-alpine` (volume `postgres16_data`); CI integrasi memakai `postgis/postgis:16-3.5`, major PostgreSQL dan PostGIS sama. Sumber kontrak [schema.prisma](../prisma/schema.prisma), [migrations](../prisma/migrations/), [setup-postgis](../scripts/setup-postgis.ts) dan adapter spasial. Schema mempunyai 20 model; kolom Json menggunakan JSONB PostgreSQL.

Geometry dinyatakan `Unsupported`: Area/AreaStage/PolygonFeature MultiPolygon SRID 4326, Submission/Attachment Point SRID 4326. Prisma melacak kolom tetapi tidak memberi API baca/tulis typed; SQL PostGIS tetap diperlukan.

## Entity relationship diagram

```mermaid
erDiagram
  User ||--o{ ProjectMember : anggota
  Project ||--o{ ProjectMember : scope
  Project ||--o{ Form : memiliki
  Form ||--o{ FormVersion : publish
  FormVersion ||--o{ Submission : pin
  Project ||--o{ Submission : kegiatan
  User ||--o{ Assignment : petugas
  Form ||--o{ Assignment : penugasan
  Submission ||--o{ Attachment : foto
  Submission ||--o{ StatusLog : audit
  WilkerstatVersion ||--o{ Area : snapshot
  WilkerstatVersion ||--o{ WilkerstatImportBatch : registry
  WilkerstatImportBatch ||--o{ WilkerstatSourceFile : sumber
  WilkerstatImportBatch ||--o{ WilkerstatMasterRow : baris
  WilkerstatImportBatch ||--o{ WilkerstatPolygonFeature : geometri
  WilkerstatVersion ||--o{ WilkerstatAreaStage : staging
  WilkerstatVersion ||--o{ ThematicDataset : pin
  ThematicDataset ||--o{ ThematicRow : isi
```

Assignment.areaCode, Submission.areaCode/areaVersionCode, ThematicRow.areaCode dan AreaCorrespondence menyimpan referensi kode/scalar, bukan semuanya FK Prisma ke Area. Query harus menjaga versi dan level secara eksplisit.

## Tables

Semua model memakai PK String id CUID. Nama tabel mengikuti nama model Prisma.

| Model | Isi dan unique penting |
|---|---|
| User | Akun/password hash, Role, isActive; email dan nip unique |
| WilkerstatVersion | code unique, year/semester, VersionStatus, legacy |
| Area | Snapshot wilayah dan dua geometri; unique versionId+level+code |
| WilkerstatAreaStage | Staging impor; unique importId+level+code |
| WilkerstatImportBatch | Dataset/scope, hash kode, stats JSONB, importedById, supersededAt |
| WilkerstatSourceFile | Metadata/sha256/bytes sumber; bytes bisa null setelah supersede, audit tetap |
| WilkerstatMasterRow | Kode, kolom hierarki, data sumber JSONB; unique batchId+code |
| WilkerstatPolygonFeature | Layer/code/props/geom; unique batchId+layer+code |
| AreaCorrespondence | Pasangan kode/versi dan CorrespondenceType |
| ThematicDataset | name, versionId, level, columns JSONB |
| ThematicRow | data JSONB; unique datasetId+areaCode |
| ApiClient | keyHash SHA-256 unique, isActive; plaintext key tidak disimpan |
| Project | slug unique, ProjectStatus, periode/settings |
| ProjectMember | ProjectRole; unique userId+projectId |
| Form | geoConfig/modes JSONB; unique projectId+slug; isActive |
| FormVersion | schema/uiSchema/builderConfig JSONB; unique formId+version, immutable |
| Submission | project/formVersion pin, data JSONB, geom/status/mode, submittedById opsional; unique submittedById+clientSubmissionId |
| Attachment | submissionId, URL, EXIF JSONB, orderIndex, Point |
| StatusLog | fromStatus/toStatus, changedById/note, waktu; audit submission |
| Assignment | userId/formId/areaCode; unique ketiganya |

FormVersion membatasi penghapusan Form melalui relation Restrict. Attachment/StatusLog cascade terhadap Submission; ProjectMember cascade terhadap Project. Registry batch memiliki cascade untuk sumber/baris/feature. Jangan menganggap semua cascade aman dijalankan tanpa menjaga immutable data.

## Enums

| Enum | Nilai |
|---|---|
| Role | ADMIN, ENUMERATOR, SUPERVISOR |
| AreaLevel | PROVINSI, KABUPATEN, KECAMATAN, DESA, SLS, SUB_SLS |
| VersionStatus | DRAFT, ACTIVE, ARCHIVED, CANCELLED |
| WilkerstatDataset | MFD, MSUBSLS, MBS_BS2020, MBS_BS2010, HIRARKI_SLS, POLYGON |
| WilkerstatPolygonLayer | SUB_SLS, BS_2020, BS_2010 |
| CorrespondenceType | SPLIT, MERGE, RENAME, UNCHANGED, NEW, DELETED |
| ProjectStatus | DRAFT, ACTIVE, CLOSED, ARCHIVED |
| ProjectRole | MANAGER, REVIEWER, VIEWER |
| SubmissionStatus | DRAFT, PENDING, APPROVED, REJECTED, REVISION |
| SubmissionMode | ENUMERATOR, SELF |

Blok sensus 2010/2020 bukan AreaLevel; kode dapat bertabrakan dan disimpan per batch/layer di registry.

## Indexing strategy

- Area versionId+level dan versionId+parentCode untuk query hierarchy; keunikan memasukkan level.
- Submission projectId+status, formVersionId, areaCode dan submittedById untuk review/ekspor.
- Registry batch versionId+dataset+scopeCode+supersededAt; partial unique `wilkerstat_batch_current_slot` memastikan satu batch current (`supersededAt IS NULL`).
- MasterRow unique batch+code dan index batch+kode hierarki; PolygonFeature unique batch+layer+code.
- GIST pada geometri Area penuh/simplified, Submission, Attachment, AreaStage dan PolygonFeature; GIN pada Submission.data.
- SQL idempotensi menambah unique submittedById+clientSubmissionId. Null submittedBy pada submission publik tidak memberikan deduplikasi outbox enumerator yang sama.

Partial unique dan GIST berasal dari SQL migration/setup, bukan kemampuan Prisma schema saja. Jangan menghapus index sebagai optimasi opsional.

## Migrations

| Urutan/path aktual | Fungsi |
|---|---|
| `20251209101702_add_desa_to_sls_boundary/migration.sql` | Riwayat V1 SLSBoundary; bukan baseline V2 baru |
| `20260719000000_submission_idempotency_v1_retirement/migration.sql` | Kolom clientSubmissionId/answerWilkerstatVersionCode dan unique idempotensi, tanpa drop V1 |
| `20260725000000_wilkerstat_master_registry/migration.sql` | Registry, source/master/polygon/staging, legacy version dan index current slot |
| `fix_category_enum.sql`, `migrate_to_kbli_category.sql` | SQL historis kategori V1, bukan urutan runtime deployment V2 |

Entrypoint web menjalankan dua SQL Juli melalui `prisma db execute --schema=prisma/schema.prisma --file=...` pada `DIRECT_DATABASE_URL` bila ada, lalu DATABASE_URL fallback. SQL memakai pemeriksaan eksistensi agar pengulangan terkontrol; SQL registry juga mengganti enum/index lama dengan guard, bukan sekadar menambah tabel. Ini tidak sama dengan replay semua migration historis memakai migrate deploy, dan tidak menjamin bootstrap DB produksi kosong.

Untuk perubahan baru: ubah schema serta SQL aditif yang direview, generate client, validasi migrasi pada PostGIS disposable, dan perbarui kontrak test/runbook. Jangan menjalankan `prisma db push` produksi. `bun run db:push` adalah sinkronisasi schema development saja; bukan strategi deployment.

## Seeding

`bun run db:seed` menanam akun uji seragam dari `prisma/test-accounts.ts` (lihat [testing](testing.md)) dan menolak production, host non-lokal, serta DB selain `sigura`, `*_dev`, `*_test`; `bun run create:admin` membuat admin dari environment; `bun run seed:bps-users` tanpa env membuat lima enumerator sintetis `uji.enumeratorNN@test.local` (password `Test1234!`, ditolak di production); dengan `BPS_USERNAMES_FILE` (path daftar username di luar repo) dan `BPS_USER_PASSWORD` (minimal 12 karakter) ia membuat akun `<username>@bps.go.id`. Daftar asli tidak ter-track. Entrypoint web hanya menjalankan seed BPS bila `BPS_USERNAMES_FILE` menunjuk berkas yang ada, failure dicatat tanpa menghentikan start. Workflow juga membuat admin bila belum ada. Seed akun tidak membuat master wilayah operasional: impor/release GIS tetap terpisah.

## Aturan akses data

FormVersion published dan Submission.formVersionId tidak boleh diedit/diretarget. Validasi terhadap schema versi asal, metadata otoritatif ditetapkan server. RBAC kegiatan/assignment dan scope versi wajib pada semua query wilayah; Area snapshot tidak boleh tercampur dengan batch registry historis.

Reimport membuat batch baru, supersede batch lama, dan menjaga metadata/hash audit; sumber bytes lama dapat dipensiunkan sesuai kontrak. Readiness dihitung dari slot/hash/manifest, bukan boolean manual. Database membutuhkan minimal satu WilkerstatVersion ACTIVE dengan Area sebelum deployment dinyatakan siap.

SQL spatial web berada di adapter `src/infrastructure/database/repositories/spatial`. Default SQL parameterized; Unsafe hanya tooling/DDL input terkontrol yang direview.

## Migration notes

Entrypoint web menjalankan SQL 20260719 lalu 20260725. Image GIS tidak menyalin dan tidak menjalankan file migrasi. Jangan membuat file migrasi fiktif.

Retirement V1 adalah langkah operator terpisah dengan backup restore-tested, maintenance window dan konfirmasi eksplisit; [operations](operations.md#rollback) menjelaskan gate. Tidak ada drop tabel, seed, backfill atau migration yang dijalankan oleh standardisasi dokumentasi.
