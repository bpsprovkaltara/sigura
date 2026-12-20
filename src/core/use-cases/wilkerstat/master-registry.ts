import { AppError } from "@/core/errors/app-error";
import type { JsonObject } from "@/core/entities/wilkerstat/types";
import type {
    ImportBatch,
    MasterRow,
    MasterRowQuery,
    NewSourceFile,
    SourceFile,
    WilkerstatRepository,
} from "@/core/repositories/wilkerstat-repository";
import { resolveMasterDataset } from "@/core/services/wilkerstat/datasets";
import { parseVersionCode } from "@/core/services/wilkerstat/version-code";

const PROVINCE_SCOPE = "65";
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;

export type MasterRegistryRepository = Pick<
    WilkerstatRepository,
    | "transaction"
    | "findVersionByCode"
    | "findCurrentBatch"
    | "supersedeCurrentBatch"
    | "createMasterBatch"
    | "saveMasterRows"
    | "listMasterRows"
    | "listBatches"
    | "findSourceFile"
>;

export interface ImportMasterInput {
    versionCode: string;
    dataset: string;
    importedById: string;
    rows: MasterRow[];
    rowCount: number;
    codeSetHash: string;
    stats: JsonObject;
    sourceFile: NewSourceFile;
}

export interface ImportMasterResult {
    batchId: string;
    versionCode: string;
    dataset: ImportBatch["dataset"];
    rowCount: number;
    stats: JsonObject;
    alreadyApplied?: true;
}

export async function importMaster(repository: MasterRegistryRepository, input: ImportMasterInput): Promise<ImportMasterResult> {
    const version = parseVersionCode(input.versionCode);
    const spec = resolveMasterDataset(input.dataset);

    return repository.transaction(async (tx) => {
        const record = await repository.findVersionByCode(version.code, tx);
        if (!record) {
            throw new AppError("NOT_FOUND", `Versi ${version.code} belum dibuat — buat versi lebih dulu sebelum mengimpor master`);
        }
        if (record.status !== "DRAFT") {
            throw new AppError("CONFLICT", `Versi ${version.code} berstatus ${record.status}, hanya versi DRAFT yang bisa diimpor`);
        }

        const slot = { versionId: record.id, dataset: spec.dataset, scopeCode: PROVINCE_SCOPE } as const;
        const current = await repository.findCurrentBatch(slot, tx);
        if (current) {
            const hashes = (current.files ?? [])
                .map((file) => file.sha256)
                .filter((hash) => hash.length > 0);
            if (hashes.length === 0) {
                throw new AppError(
                    "CONFLICT",
                    "Batch master aktif tidak memiliki hash file sumber — impor dihentikan",
                );
            }
            if (hashes.includes(input.sourceFile.sha256)) {
                return {
                    alreadyApplied: true,
                    batchId: current.id,
                    versionCode: record.code,
                    dataset: spec.dataset,
                    rowCount: current.rowCount,
                    stats: current.stats,
                };
            }
        }
        await repository.supersedeCurrentBatch(slot, tx);
        const batch = await repository.createMasterBatch(
            {
                ...slot,
                importedById: input.importedById,
                rowCount: input.rowCount,
                codeSetHash: input.codeSetHash,
                stats: input.stats,
                sourceFile: input.sourceFile,
            },
            tx
        );
        await repository.saveMasterRows(batch.id, input.rows, tx);

        return { batchId: batch.id, versionCode: record.code, dataset: spec.dataset, rowCount: input.rowCount, stats: input.stats };
    });
}

export function listMasterRows(
    repository: MasterRegistryRepository,
    rawVersionCode: string,
    rawDataset: string,
    query: Partial<Omit<MasterRowQuery, "versionCode" | "dataset">>
) {
    const version = parseVersionCode(rawVersionCode);
    const spec = resolveMasterDataset(rawDataset);
    return repository.listMasterRows({
        versionCode: version.code,
        dataset: spec.dataset,
        page: Math.max(1, Number(query.page) || 1),
        pageSize: Math.min(MAX_PAGE_SIZE, Math.max(1, Number(query.pageSize) || DEFAULT_PAGE_SIZE)),
        q: query.q?.trim() || undefined,
        kdkab: query.kdkab,
        kdkec: query.kdkec,
        kddesa: query.kddesa,
    });
}

export async function listMasterBatches(repository: MasterRegistryRepository, rawVersionCode: string, rawDataset: string) {
    const version = parseVersionCode(rawVersionCode);
    const spec = resolveMasterDataset(rawDataset);
    const record = await repository.findVersionByCode(version.code);
    if (!record) {
        throw new AppError("NOT_FOUND", `Versi ${version.code} tidak ditemukan`);
    }
    return repository.listBatches({ versionId: record.id, dataset: spec.dataset, scopeCode: PROVINCE_SCOPE });
}

export async function downloadSourceFile(
    repository: MasterRegistryRepository,
    batchId: string,
    fileId: string
): Promise<SourceFile> {
    const file = await repository.findSourceFile(batchId, fileId);
    if (!file) {
        throw new AppError("NOT_FOUND", "File sumber tidak ditemukan");
    }
    if (!file.bytes) {
        throw new AppError("GONE", "File sumber batch ini sudah dikosongkan setelah disupersede — metadata tetap tersimpan");
    }
    return file;
}
