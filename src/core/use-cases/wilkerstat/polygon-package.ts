import { AppError } from "@/core/errors/app-error";
import { PROVINCE_CODE, REQUIRED_KABUPATEN_CODES } from "@/core/entities/wilkerstat/levels";
import type { JsonObject } from "@/core/entities/wilkerstat/types";
import type {
    NewSourceFile,
    PolygonFeature,
    WilkerstatRepository,
} from "@/core/repositories/wilkerstat-repository";
import { parseVersionCode } from "@/core/services/wilkerstat/version-code";
import { POLYGON_LAYERS } from "@/core/services/wilkerstat/datasets";

const REQUIRED_MASTER_DATASETS = ["MSUBSLS", "MBS_BS2020"] as const;

export type PolygonPackageRepository = Pick<
    WilkerstatRepository,
    | "transaction"
    | "findVersionByCode"
    | "findCurrentBatch"
    | "supersedeCurrentBatch"
    | "createPolygonBatch"
    | "savePolygonFeatures"
    | "countPolygonOverlaps"
    | "replaceBatchStats"
>;

export type PolygonReadRepository = Pick<WilkerstatRepository, "polygonStatus" | "polygonPreview">;

export interface ImportPolygonPackageInput {
    versionCode: string;
    scopeCode: string;
    importedById: string;
    features: PolygonFeature[];
    rowCount: number;
    codeSetHash: string;
    stats: JsonObject;
    sourceFiles: NewSourceFile[];
}

export interface ImportPolygonPackageResult {
    batchId: string;
    versionCode: string;
    scopeCode: string;
    rowCount: number;
    stats: JsonObject;
}

export async function importPolygonPackage(
    repository: PolygonPackageRepository,
    input: ImportPolygonPackageInput
): Promise<ImportPolygonPackageResult> {
    const version = parseVersionCode(input.versionCode);
    assertKabupatenScope(input.scopeCode);

    return repository.transaction(async (tx) => {
        const record = await repository.findVersionByCode(version.code, tx);
        if (!record) {
            throw new AppError("NOT_FOUND", `Versi ${version.code} belum dibuat — buat versi lebih dulu sebelum mengimpor polygon`);
        }
        if (record.status !== "DRAFT") {
            throw new AppError("CONFLICT", `Versi ${version.code} berstatus ${record.status}, hanya versi DRAFT yang bisa diimpor`);
        }

        const missing = await findMissingMasterBatches(repository, record.id, tx);
        if (missing.length > 0) {
            throw new AppError(
                "CONFLICT",
                `Versi ${version.code} belum punya ${missing.join(" dan ")} — set kodenya dipakai untuk memverifikasi geometri`
            );
        }

        const slot = { versionId: record.id, dataset: "POLYGON" as const, scopeCode: input.scopeCode };
        await repository.supersedeCurrentBatch(slot, tx);
        const batch = await repository.createPolygonBatch(
            {
                ...slot,
                importedById: input.importedById,
                rowCount: input.rowCount,
                codeSetHash: input.codeSetHash,
                stats: input.stats,
                sourceFiles: input.sourceFiles,
            },
            tx
        );
        await repository.savePolygonFeatures(batch.id, input.features, tx);
        const overlaps = await repository.countPolygonOverlaps(batch.id, tx);
        const stats: JsonObject = {
            ...input.stats,
            warnings: overlaps
                .filter((entry) => entry.pairs > 0)
                .map((entry) => ({
                    kind: `overlap${entry.layer}`,
                    count: entry.pairs,
                    sample: [],
                })),
        };
        await repository.replaceBatchStats(batch.id, stats, tx);

        return {
            batchId: batch.id,
            versionCode: record.code,
            scopeCode: input.scopeCode,
            rowCount: input.rowCount,
            stats,
        };
    });
}

export async function getPolygonStatus(
    repository: PolygonReadRepository,
    rawVersionCode: string,
    scopeCode: string
) {
    const version = parseVersionCode(rawVersionCode);
    assertKabupatenScope(scopeCode);
    const batch = await repository.polygonStatus({ versionCode: version.code, scopeCode });
    if (!batch) {
        throw new AppError("NOT_FOUND", `Belum ada paket polygon ${scopeCode} untuk versi ${version.code}`);
    }
    return batch;
}

export function getPolygonPreview(
    repository: PolygonReadRepository,
    rawVersionCode: string,
    scopeCode: string,
    rawLayer: string
) {
    const version = parseVersionCode(rawVersionCode);
    assertKabupatenScope(scopeCode);
    return repository.polygonPreview({
        versionCode: version.code,
        scopeCode,
        layer: resolvePolygonLayer(rawLayer),
    });
}

async function findMissingMasterBatches(
    repository: PolygonPackageRepository,
    versionId: string,
    tx: Parameters<PolygonPackageRepository["findVersionByCode"]>[1]
) {
    const batches = await Promise.all(
        REQUIRED_MASTER_DATASETS.map(async (dataset) => ({
            dataset,
            batch: await repository.findCurrentBatch({ versionId, dataset, scopeCode: PROVINCE_CODE }, tx),
        }))
    );
    return batches.filter(({ batch }) => !batch).map(({ dataset }) => dataset);
}

function assertKabupatenScope(scopeCode: string): void {
    if (!REQUIRED_KABUPATEN_CODES.includes(scopeCode as (typeof REQUIRED_KABUPATEN_CODES)[number])) {
        throw new AppError("VALIDATION", `kabCode harus salah satu dari ${REQUIRED_KABUPATEN_CODES.join(", ")}`);
    }
}

function resolvePolygonLayer(rawLayer: string) {
    const layer = POLYGON_LAYERS.find(
        (candidate) => candidate.layer.toLowerCase() === String(rawLayer ?? "").trim().toLowerCase()
    )?.layer;
    if (!layer) {
        throw new AppError("VALIDATION", `layer harus salah satu dari ${POLYGON_LAYERS.map((entry) => entry.layer).join(", ")}`);
    }
    return layer;
}
