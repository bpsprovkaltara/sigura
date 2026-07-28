-- Registry master Wilkerstat terpisah dan versioned.
--
-- Menggantikan (bukan menumpuk) migrasi atomic-import yang tidak pernah
-- dirilis. Idempoten: setup integration test memutarnya dua kali.
--
-- Bentuk akhir:
--   * Area = snapshot operasional, dibangun atomik saat release.
--   * WilkerstatImportBatch + MasterRow/PolygonFeature/SourceFile = registry
--     data mentah yang dapat ditelusuri, di-key per batch.
--   * Blok Sensus TIDAK masuk AreaLevel — idbs BS2010/BS2020 tabrakan 57%,
--     dan BS bukan bagian hierarki operasional.

BEGIN;

SELECT pg_advisory_xact_lock(hashtext('sigura:migrations'));

-- ------------------------------------------------------------------
-- Enum
-- ------------------------------------------------------------------

ALTER TYPE "VersionStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'WilkerstatDataset') THEN
    CREATE TYPE "WilkerstatDataset" AS ENUM (
      'MFD', 'MSUBSLS', 'MBS_BS2020', 'MBS_BS2010', 'HIRARKI_SLS', 'POLYGON'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'WilkerstatPolygonLayer') THEN
    CREATE TYPE "WilkerstatPolygonLayer" AS ENUM ('SUB_SLS', 'BS_2020', 'BS_2010');
  END IF;
END $$;

-- Database dev yang sempat memakai importer atomic punya BLOK_SENSUS di
-- AreaLevel. Nilai enum tidak bisa di-DROP, jadi type-nya dibangun ulang.
-- Tidak pernah jalan di production (migrasi itu tidak pernah dirilis).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum value
    JOIN pg_type type ON type.oid = value.enumtypid
    WHERE type.typname = 'AreaLevel' AND value.enumlabel = 'BLOK_SENSUS'
  ) THEN
    DELETE FROM "Area" WHERE "level" = 'BLOK_SENSUS';
    IF to_regclass('"WilkerstatAreaStage"') IS NOT NULL THEN
      DELETE FROM "WilkerstatAreaStage" WHERE "level" = 'BLOK_SENSUS';
    END IF;

    ALTER TYPE "AreaLevel" RENAME TO "AreaLevel_pre_registry";
    CREATE TYPE "AreaLevel" AS ENUM (
      'PROVINSI', 'KABUPATEN', 'KECAMATAN', 'DESA', 'SLS', 'SUB_SLS'
    );
    ALTER TABLE "Area"
      ALTER COLUMN "level" TYPE "AreaLevel" USING "level"::text::"AreaLevel";
    IF to_regclass('"WilkerstatAreaStage"') IS NOT NULL THEN
      ALTER TABLE "WilkerstatAreaStage"
        ALTER COLUMN "level" TYPE "AreaLevel" USING "level"::text::"AreaLevel";
    END IF;
    IF to_regclass('"ThematicDataset"') IS NOT NULL THEN
      ALTER TABLE "ThematicDataset"
        ALTER COLUMN "level" TYPE "AreaLevel" USING "level"::text::"AreaLevel";
    END IF;
    DROP TYPE "AreaLevel_pre_registry";
  END IF;
END $$;

-- ------------------------------------------------------------------
-- Area: unique per level (SLS dan SUB_SLS bisa berbagi prefix kode)
-- ------------------------------------------------------------------

DROP INDEX IF EXISTS "Area_versionId_code_key";
CREATE UNIQUE INDEX IF NOT EXISTS "Area_versionId_level_code_key"
  ON "Area"("versionId", "level", "code");

ALTER TABLE "WilkerstatVersion"
  ADD COLUMN IF NOT EXISTS "legacy" BOOLEAN NOT NULL DEFAULT false;

-- ------------------------------------------------------------------
-- Staging release (dipakai WilkerstatStagingRepository)
-- ------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS "WilkerstatAreaStage" (
  "id" TEXT NOT NULL,
  "importId" TEXT NOT NULL,
  "versionId" TEXT NOT NULL,
  "kabCode" TEXT NOT NULL,
  "level" "AreaLevel" NOT NULL,
  "code" TEXT NOT NULL,
  "parentCode" TEXT,
  "name" TEXT NOT NULL,
  "attrs" JSONB,
  "geom" geometry(MultiPolygon,4326),
  "geom_simplified" geometry(MultiPolygon,4326),

  CONSTRAINT "WilkerstatAreaStage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WilkerstatAreaStage_versionId_fkey"
    FOREIGN KEY ("versionId") REFERENCES "WilkerstatVersion"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "WilkerstatAreaStage_importId_level_code_key"
  ON "WilkerstatAreaStage"("importId", "level", "code");
CREATE INDEX IF NOT EXISTS "WilkerstatAreaStage_importId_level_idx"
  ON "WilkerstatAreaStage"("importId", "level");
CREATE INDEX IF NOT EXISTS "WilkerstatAreaStage_versionId_kabCode_idx"
  ON "WilkerstatAreaStage"("versionId", "kabCode");
CREATE INDEX IF NOT EXISTS "wilkerstat_area_stage_geom_gist_idx"
  ON "WilkerstatAreaStage" USING GIST ("geom");

-- ------------------------------------------------------------------
-- Registry
-- ------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS "WilkerstatImportBatch" (
  "id" TEXT NOT NULL,
  "versionId" TEXT NOT NULL,
  "dataset" "WilkerstatDataset" NOT NULL,
  "scopeCode" TEXT NOT NULL,
  "rowCount" INTEGER NOT NULL,
  "codeSetHash" TEXT NOT NULL,
  "stats" JSONB NOT NULL,
  "importedById" TEXT NOT NULL,
  "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "supersededAt" TIMESTAMP(3),

  CONSTRAINT "WilkerstatImportBatch_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WilkerstatImportBatch_versionId_fkey"
    FOREIGN KEY ("versionId") REFERENCES "WilkerstatVersion"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

-- Nama mengikuti konvensi Prisma supaya `db push` di dev tidak menamai ulang.
CREATE INDEX IF NOT EXISTS "WilkerstatImportBatch_versionId_dataset_scopeCode_supersede_idx"
  ON "WilkerstatImportBatch"("versionId", "dataset", "scopeCode", "supersededAt");

-- Inti model slot: maksimal satu batch aktif per (versi, dataset, scope).
-- Reimport = insert batch baru + set supersededAt pada yang lama dalam satu
-- transaksi; index ini yang membuat swap-nya atomik, bukan kolom pointer.
CREATE UNIQUE INDEX IF NOT EXISTS "wilkerstat_batch_current_slot"
  ON "WilkerstatImportBatch"("versionId", "dataset", "scopeCode")
  WHERE "supersededAt" IS NULL;

CREATE TABLE IF NOT EXISTS "WilkerstatSourceFile" (
  "id" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "originalName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "byteSize" INTEGER NOT NULL,
  "sha256" TEXT NOT NULL,
  "bytes" BYTEA,

  CONSTRAINT "WilkerstatSourceFile_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WilkerstatSourceFile_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "WilkerstatImportBatch"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "WilkerstatSourceFile_batchId_idx"
  ON "WilkerstatSourceFile"("batchId");

CREATE TABLE IF NOT EXISTS "WilkerstatMasterRow" (
  "id" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "kdkab" TEXT NOT NULL,
  "kdkec" TEXT NOT NULL,
  "kddesa" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "data" JSONB NOT NULL,

  CONSTRAINT "WilkerstatMasterRow_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WilkerstatMasterRow_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "WilkerstatImportBatch"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "WilkerstatMasterRow_batchId_code_key"
  ON "WilkerstatMasterRow"("batchId", "code");
CREATE INDEX IF NOT EXISTS "WilkerstatMasterRow_batchId_kdkab_kdkec_kddesa_idx"
  ON "WilkerstatMasterRow"("batchId", "kdkab", "kdkec", "kddesa");

CREATE TABLE IF NOT EXISTS "WilkerstatPolygonFeature" (
  "id" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "layer" "WilkerstatPolygonLayer" NOT NULL,
  "code" TEXT NOT NULL,
  "props" JSONB,
  "geom" geometry(MultiPolygon,4326),

  CONSTRAINT "WilkerstatPolygonFeature_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WilkerstatPolygonFeature_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "WilkerstatImportBatch"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "WilkerstatPolygonFeature_batchId_layer_code_key"
  ON "WilkerstatPolygonFeature"("batchId", "layer", "code");
CREATE INDEX IF NOT EXISTS "WilkerstatPolygonFeature_batchId_layer_idx"
  ON "WilkerstatPolygonFeature"("batchId", "layer");
CREATE INDEX IF NOT EXISTS "wilkerstat_polygon_feature_geom_gist_idx"
  ON "WilkerstatPolygonFeature" USING GIST ("geom");

-- ------------------------------------------------------------------
-- Data
-- ------------------------------------------------------------------

-- 2024.1 dirilis sebelum registry ada: tidak punya batch, jadi verifikasi
-- manifest saat rollback harus melewatinya.
UPDATE "WilkerstatVersion" SET "legacy" = true WHERE "code" = '2024.1';

-- DRAFT 2025.1 adalah hasil importer lama yang disupersede. Dibuang beserta
-- Area-nya; arsitektur registry dimulai dari versi berikutnya.
DELETE FROM "Area"
WHERE "versionId" IN (
  SELECT "id" FROM "WilkerstatVersion" WHERE "code" = '2025.1' AND "status" = 'DRAFT'
);
DELETE FROM "WilkerstatVersion" WHERE "code" = '2025.1' AND "status" = 'DRAFT';

COMMIT;
