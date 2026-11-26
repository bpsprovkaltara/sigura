import { createHash } from "node:crypto";
import { AppError } from "@/core/errors/app-error";
import type { MasterRow } from "@/core/repositories/wilkerstat-repository";
import { resolveMasterDataset } from "@/core/services/wilkerstat/datasets";
import { parseVersionCode } from "@/core/services/wilkerstat/version-code";
import {
  downloadSourceFile,
  importMaster,
  listMasterBatches,
  listMasterRows,
} from "@/core/use-cases/wilkerstat/master-registry";
import { getPolygonPreview, getPolygonStatus, importPolygonPackage } from "@/core/use-cases/wilkerstat/polygon-package";
import { reportReadiness } from "@/core/use-cases/wilkerstat/readiness";
import { releaseVersion, rollbackVersion } from "@/core/use-cases/wilkerstat/release";
import { cancelVersion, createVersion, listVersions } from "@/core/use-cases/wilkerstat/version-lifecycle";
import { gisPrisma } from "@/infrastructure/database/gis-prisma";
import { PrismaWilkerstatRepository } from "@/infrastructure/database/repositories/spatial/prisma-wilkerstat-repository";
import { conflictOnWilkerstatSlot } from "@/infrastructure/database/unique-violation";
import { WilkerstatMasterParser } from "@/infrastructure/import/wilkerstat/master-parser";
import { parsePolygonUpload, type PolygonUpload } from "@/infrastructure/import/wilkerstat/polygon-upload";

interface MasterUpload {
  buffer: Buffer;
  originalname: string;
  mimetype?: string;
}

type MasterRegistry = PrismaWilkerstatRepository;

/** Lifecycle dan impor Wilkerstat; client GIS (pool kecil, URL direct). */
export function wilkerstat() {
  const repository = new PrismaWilkerstatRepository(gisPrisma());
  const parser = new WilkerstatMasterParser();
  return {
    importPolygon: async (code: string, kabCode: string, files: PolygonUpload, userId: string) => {
      const input = parsePolygonUpload(code, kabCode, files, userId);
      const result = await conflictOnWilkerstatSlot(
        () => importPolygonPackage(repository, input),
        "Import polygon lain sedang berjalan untuk kabupaten ini",
      );
      return { ...result, kabCode: result.scopeCode };
    },
    polygonStatus: (code: string, kabCode: string) => getPolygonStatus(repository, code, kabCode),
    polygonPreview: (code: string, kabCode: string, layer: string) => getPolygonPreview(repository, code, kabCode, layer),
    listVersions: () => listVersions(repository),
    createVersion: (code: string) => createVersion(repository, code),
    report: (code: string) => reportReadiness(repository, code),
    cancelVersion: (code: string) => cancelVersion(repository, code),
    release: (code: string) => releaseVersion(repository, code),
    rollback: (code: string) => rollbackVersion(repository, code),
    importMaster: (code: string, dataset: string, file: MasterUpload, userId: string) =>
      importMasterUpload(repository, parser, code, dataset, file, userId),
    listMasterRows: (
      code: string,
      dataset: string,
      query: Parameters<typeof listMasterRows>[3],
    ) => listMasterRows(repository, code, dataset, query),
    listMasterBatches: (code: string, dataset: string) => listMasterBatchDtos(repository, code, dataset),
    downloadSourceFile: (batchId: string, fileId: string) => downloadSourceFile(repository, batchId, fileId),
  };
}

async function importMasterUpload(
  repository: MasterRegistry,
  parser: WilkerstatMasterParser,
  rawVersionCode: string,
  rawDataset: string,
  file: MasterUpload,
  userId: string,
) {
  if (!file.buffer.length) {
    throw new AppError("VALIDATION", "File master wajib diunggah");
  }
  const spec = resolveMasterDataset(rawDataset);
  const parsed = parser.parse(file.buffer, spec, parseVersionCode(rawVersionCode));
  return conflictOnWilkerstatSlot(
    () =>
      importMaster(repository, {
        versionCode: rawVersionCode,
        dataset: rawDataset,
        importedById: userId,
        rows: parsed.rows as unknown as MasterRow[],
        rowCount: parsed.rowCount,
        codeSetHash: parsed.codeSetHash,
        stats: parsed.stats,
        sourceFile: {
          originalName: file.originalname,
          mimeType: file.mimetype ?? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          byteSize: file.buffer.length,
          sha256: createHash("sha256").update(file.buffer).digest("hex"),
          bytes: new Uint8Array(file.buffer),
        },
      }),
    `Import ${spec.label} lain sedang berjalan untuk versi ini — coba lagi`,
  );
}

async function listMasterBatchDtos(repository: MasterRegistry, rawVersionCode: string, rawDataset: string) {
  try {
    const batches = await listMasterBatches(repository, rawVersionCode, rawDataset);
    return batches.map((batch) => ({
      ...batch,
      current: batch.supersededAt === null,
      files: (batch.files ?? []).map((file) => ({ ...file, available: batch.supersededAt === null })),
    }));
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") return [];
    throw error;
  }
}
