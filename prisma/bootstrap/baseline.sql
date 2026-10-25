-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "postgis";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'ENUMERATOR', 'SUPERVISOR');

-- CreateEnum
CREATE TYPE "AreaLevel" AS ENUM ('PROVINSI', 'KABUPATEN', 'KECAMATAN', 'DESA', 'SLS', 'SUB_SLS');

-- CreateEnum
CREATE TYPE "VersionStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "WilkerstatDataset" AS ENUM ('MFD', 'MSUBSLS', 'MBS_BS2020', 'MBS_BS2010', 'HIRARKI_SLS', 'POLYGON');

-- CreateEnum
CREATE TYPE "WilkerstatPolygonLayer" AS ENUM ('SUB_SLS', 'BS_2020', 'BS_2010');

-- CreateEnum
CREATE TYPE "CorrespondenceType" AS ENUM ('SPLIT', 'MERGE', 'RENAME', 'UNCHANGED', 'NEW', 'DELETED');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProjectRole" AS ENUM ('MANAGER', 'REVIEWER', 'VIEWER');

-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'REVISION');

-- CreateEnum
CREATE TYPE "SubmissionMode" AS ENUM ('ENUMERATOR', 'SELF');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'ENUMERATOR',
    "phone" TEXT,
    "nip" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WilkerstatVersion" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "semester" INTEGER NOT NULL,
    "status" "VersionStatus" NOT NULL DEFAULT 'DRAFT',
    "legacy" BOOLEAN NOT NULL DEFAULT false,
    "sourceFile" TEXT,
    "importedAt" TIMESTAMP(3),

    CONSTRAINT "WilkerstatVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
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

    CONSTRAINT "Area_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WilkerstatAreaStage" (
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

    CONSTRAINT "WilkerstatAreaStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WilkerstatImportBatch" (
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

    CONSTRAINT "WilkerstatImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WilkerstatSourceFile" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "bytes" BYTEA,

    CONSTRAINT "WilkerstatSourceFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WilkerstatMasterRow" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kdkab" TEXT NOT NULL,
    "kdkec" TEXT NOT NULL,
    "kddesa" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "data" JSONB NOT NULL,

    CONSTRAINT "WilkerstatMasterRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WilkerstatPolygonFeature" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "layer" "WilkerstatPolygonLayer" NOT NULL,
    "code" TEXT NOT NULL,
    "props" JSONB,
    "geom" geometry(MultiPolygon,4326),

    CONSTRAINT "WilkerstatPolygonFeature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AreaCorrespondence" (
    "id" TEXT NOT NULL,
    "fromVersionId" TEXT NOT NULL,
    "toVersionId" TEXT NOT NULL,
    "fromCode" TEXT NOT NULL,
    "toCode" TEXT NOT NULL,
    "type" "CorrespondenceType" NOT NULL,

    CONSTRAINT "AreaCorrespondence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ThematicDataset" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "source" TEXT,
    "versionId" TEXT NOT NULL,
    "level" "AreaLevel" NOT NULL,
    "columns" JSONB NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ThematicDataset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ThematicRow" (
    "id" TEXT NOT NULL,
    "datasetId" TEXT NOT NULL,
    "areaCode" TEXT NOT NULL,
    "data" JSONB NOT NULL,

    CONSTRAINT "ThematicRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApiClient" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApiClient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "periodStart" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "status" "ProjectStatus" NOT NULL DEFAULT 'DRAFT',
    "settings" JSONB,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectMember" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "role" "ProjectRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Form" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "geoConfig" JSONB NOT NULL,
    "modes" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Form_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FormVersion" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "schema" JSONB NOT NULL,
    "uiSchema" JSONB,
    "builderConfig" JSONB,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedById" TEXT NOT NULL,

    CONSTRAINT "FormVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Submission" (
    "id" TEXT NOT NULL,
    "clientSubmissionId" TEXT,
    "formVersionId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "accuracy" DOUBLE PRECISION,
    "areaCode" TEXT,
    "wilkerstatVersionCode" TEXT,
    "answerWilkerstatVersionCode" TEXT,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'PENDING',
    "mode" "SubmissionMode" NOT NULL,
    "submittedById" TEXT,
    "geom" geometry(Point,4326),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Submission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Attachment" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "exif" JSONB,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "geom" geometry(Point,4326),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Attachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StatusLog" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "fromStatus" "SubmissionStatus",
    "toStatus" "SubmissionStatus" NOT NULL,
    "changedById" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StatusLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Assignment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "areaCode" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Assignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_nip_key" ON "User"("nip");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE UNIQUE INDEX "WilkerstatVersion_code_key" ON "WilkerstatVersion"("code");

-- CreateIndex
CREATE INDEX "WilkerstatVersion_status_idx" ON "WilkerstatVersion"("status");

-- CreateIndex
CREATE INDEX "Area_versionId_level_idx" ON "Area"("versionId", "level");

-- CreateIndex
CREATE INDEX "Area_versionId_parentCode_idx" ON "Area"("versionId", "parentCode");

-- CreateIndex
CREATE UNIQUE INDEX "Area_versionId_level_code_key" ON "Area"("versionId", "level", "code");

-- CreateIndex
CREATE INDEX "WilkerstatAreaStage_importId_level_idx" ON "WilkerstatAreaStage"("importId", "level");

-- CreateIndex
CREATE INDEX "WilkerstatAreaStage_versionId_kabCode_idx" ON "WilkerstatAreaStage"("versionId", "kabCode");

-- CreateIndex
CREATE UNIQUE INDEX "WilkerstatAreaStage_importId_level_code_key" ON "WilkerstatAreaStage"("importId", "level", "code");

-- CreateIndex
CREATE INDEX "WilkerstatImportBatch_versionId_dataset_scopeCode_supersede_idx" ON "WilkerstatImportBatch"("versionId", "dataset", "scopeCode", "supersededAt");

-- CreateIndex
CREATE INDEX "WilkerstatSourceFile_batchId_idx" ON "WilkerstatSourceFile"("batchId");

-- CreateIndex
CREATE INDEX "WilkerstatMasterRow_batchId_kdkab_kdkec_kddesa_idx" ON "WilkerstatMasterRow"("batchId", "kdkab", "kdkec", "kddesa");

-- CreateIndex
CREATE UNIQUE INDEX "WilkerstatMasterRow_batchId_code_key" ON "WilkerstatMasterRow"("batchId", "code");

-- CreateIndex
CREATE INDEX "WilkerstatPolygonFeature_batchId_layer_idx" ON "WilkerstatPolygonFeature"("batchId", "layer");

-- CreateIndex
CREATE UNIQUE INDEX "WilkerstatPolygonFeature_batchId_layer_code_key" ON "WilkerstatPolygonFeature"("batchId", "layer", "code");

-- CreateIndex
CREATE INDEX "AreaCorrespondence_fromVersionId_fromCode_idx" ON "AreaCorrespondence"("fromVersionId", "fromCode");

-- CreateIndex
CREATE INDEX "AreaCorrespondence_toVersionId_toCode_idx" ON "AreaCorrespondence"("toVersionId", "toCode");

-- CreateIndex
CREATE INDEX "ThematicDataset_versionId_level_idx" ON "ThematicDataset"("versionId", "level");

-- CreateIndex
CREATE UNIQUE INDEX "ThematicRow_datasetId_areaCode_key" ON "ThematicRow"("datasetId", "areaCode");

-- CreateIndex
CREATE UNIQUE INDEX "ApiClient_keyHash_key" ON "ApiClient"("keyHash");

-- CreateIndex
CREATE UNIQUE INDEX "Project_slug_key" ON "Project"("slug");

-- CreateIndex
CREATE INDEX "Project_status_idx" ON "Project"("status");

-- CreateIndex
CREATE INDEX "Project_createdById_idx" ON "Project"("createdById");

-- CreateIndex
CREATE INDEX "ProjectMember_projectId_idx" ON "ProjectMember"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectMember_userId_projectId_key" ON "ProjectMember"("userId", "projectId");

-- CreateIndex
CREATE INDEX "Form_projectId_idx" ON "Form"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "Form_projectId_slug_key" ON "Form"("projectId", "slug");

-- CreateIndex
CREATE INDEX "FormVersion_formId_idx" ON "FormVersion"("formId");

-- CreateIndex
CREATE UNIQUE INDEX "FormVersion_formId_version_key" ON "FormVersion"("formId", "version");

-- CreateIndex
CREATE INDEX "Submission_projectId_status_idx" ON "Submission"("projectId", "status");

-- CreateIndex
CREATE INDEX "Submission_formVersionId_idx" ON "Submission"("formVersionId");

-- CreateIndex
CREATE INDEX "Submission_areaCode_idx" ON "Submission"("areaCode");

-- CreateIndex
CREATE INDEX "Submission_submittedById_idx" ON "Submission"("submittedById");

-- CreateIndex
CREATE UNIQUE INDEX "Submission_submittedById_clientSubmissionId_key" ON "Submission"("submittedById", "clientSubmissionId");

-- CreateIndex
CREATE INDEX "Attachment_submissionId_idx" ON "Attachment"("submissionId");

-- CreateIndex
CREATE INDEX "StatusLog_submissionId_idx" ON "StatusLog"("submissionId");

-- CreateIndex
CREATE INDEX "Assignment_formId_idx" ON "Assignment"("formId");

-- CreateIndex
CREATE INDEX "Assignment_areaCode_idx" ON "Assignment"("areaCode");

-- CreateIndex
CREATE UNIQUE INDEX "Assignment_userId_formId_areaCode_key" ON "Assignment"("userId", "formId", "areaCode");

-- AddForeignKey
ALTER TABLE "Area" ADD CONSTRAINT "Area_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "WilkerstatVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WilkerstatAreaStage" ADD CONSTRAINT "WilkerstatAreaStage_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "WilkerstatVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WilkerstatImportBatch" ADD CONSTRAINT "WilkerstatImportBatch_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "WilkerstatVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WilkerstatSourceFile" ADD CONSTRAINT "WilkerstatSourceFile_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "WilkerstatImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WilkerstatMasterRow" ADD CONSTRAINT "WilkerstatMasterRow_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "WilkerstatImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WilkerstatPolygonFeature" ADD CONSTRAINT "WilkerstatPolygonFeature_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "WilkerstatImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ThematicDataset" ADD CONSTRAINT "ThematicDataset_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "WilkerstatVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ThematicRow" ADD CONSTRAINT "ThematicRow_datasetId_fkey" FOREIGN KEY ("datasetId") REFERENCES "ThematicDataset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectMember" ADD CONSTRAINT "ProjectMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectMember" ADD CONSTRAINT "ProjectMember_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Form" ADD CONSTRAINT "Form_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormVersion" ADD CONSTRAINT "FormVersion_formId_fkey" FOREIGN KEY ("formId") REFERENCES "Form"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormVersion" ADD CONSTRAINT "FormVersion_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_formVersionId_fkey" FOREIGN KEY ("formVersionId") REFERENCES "FormVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StatusLog" ADD CONSTRAINT "StatusLog_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StatusLog" ADD CONSTRAINT "StatusLog_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_formId_fkey" FOREIGN KEY ("formId") REFERENCES "Form"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

