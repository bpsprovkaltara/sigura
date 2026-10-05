import { PrismaWilkerstatRepository } from "@/infrastructure/database/repositories/spatial/prisma-wilkerstat-repository";
import { prisma } from "@/lib/prisma";
import { cancelVersion, createVersion, listVersions } from "@/core/use-cases/wilkerstat/version-lifecycle";
import {
    downloadSourceFile,
    importMaster,
    listMasterBatches,
    listMasterRows,
    type ImportMasterInput,
} from "@/core/use-cases/wilkerstat/master-registry";
import type { MasterRowQuery } from "@/core/repositories/wilkerstat-repository";
import {
    getPolygonPreview,
    getPolygonStatus,
    importPolygonPackage,
    type ImportPolygonPackageInput,
} from "@/core/use-cases/wilkerstat/polygon-package";

const repository = new PrismaWilkerstatRepository(prisma);

export function wilkerstat() {
    return {
        listVersions: () => listVersions(repository),
        createVersion: (code: string) => createVersion(repository, code),
        cancelVersion: (code: string) => cancelVersion(repository, code),
        importMaster: (input: ImportMasterInput) => importMaster(repository, input),
        listMasterRows: (
            versionCode: string,
            dataset: string,
            query: Partial<Omit<MasterRowQuery, "versionCode" | "dataset">>
        ) => listMasterRows(repository, versionCode, dataset, query),
        listMasterBatches: (versionCode: string, dataset: string) => listMasterBatches(repository, versionCode, dataset),
        downloadSourceFile: (batchId: string, fileId: string) => downloadSourceFile(repository, batchId, fileId),
        importPolygonPackage: (input: ImportPolygonPackageInput) => importPolygonPackage(repository, input),
        getPolygonStatus: (versionCode: string, scopeCode: string) => getPolygonStatus(repository, versionCode, scopeCode),
        getPolygonPreview: (versionCode: string, scopeCode: string, layer: string) =>
            getPolygonPreview(repository, versionCode, scopeCode, layer),
    };
}
