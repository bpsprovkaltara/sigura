DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;

CREATE EXTENSION postgis;

CREATE TYPE "AreaLevel" AS ENUM (
  'PROVINSI',
  'KABUPATEN',
  'KECAMATAN',
  'DESA',
  'SLS',
  'SUB_SLS'
);

CREATE TYPE "VersionStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

CREATE TABLE "WilkerstatVersion" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "year" INTEGER NOT NULL,
  "semester" INTEGER NOT NULL,
  "status" "VersionStatus" NOT NULL DEFAULT 'DRAFT',
  "sourceFile" TEXT,
  "importedAt" TIMESTAMP(3),

  CONSTRAINT "WilkerstatVersion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WilkerstatVersion_code_key"
  ON "WilkerstatVersion"("code");

CREATE TABLE "Area" (
  "id" TEXT NOT NULL,
  "versionId" TEXT NOT NULL,
  "level" "AreaLevel" NOT NULL,
  "code" TEXT NOT NULL,
  "parentCode" TEXT,
  "name" TEXT NOT NULL,
  "attrs" JSONB,
  "geom" geometry(MultiPolygon,4326),
  "geom_simplified" geometry(MultiPolygon,4326),

  CONSTRAINT "Area_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Area_versionId_fkey"
    FOREIGN KEY ("versionId") REFERENCES "WilkerstatVersion"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "Area_versionId_code_key"
  ON "Area"("versionId", "code");
