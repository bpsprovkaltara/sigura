import { describe, expect, test } from "bun:test";
import { AppError } from "@/core/errors/app-error";
import type {
    BatchSlot,
    ImportBatch,
    NewPolygonBatch,
    PolygonFeature,
    PolygonPreviewQuery,
    WilkerstatRepository,
    WilkerstatTransaction,
    WilkerstatVersion,
} from "@/core/repositories/wilkerstat-repository";
import { getPolygonPreview, getPolygonStatus, importPolygonPackage } from "./polygon-package";

const version: WilkerstatVersion = {
    id: "version-1",
    code: "2025.2",
    year: 2025,
    semester: 2,
    status: "DRAFT",
    legacy: false,
    importedAt: null,
};

const features: PolygonFeature[] = [
    {
        layer: "SUB_SLS",
        code: "6501010001000101",
        properties: { idsubsls: "6501010001000101" },
        geometry: { type: "Polygon", coordinates: [] },
    },
];

class FakePolygonRepository
    implements
        Pick<
            WilkerstatRepository,
            | "transaction"
            | "findVersionByCode"
            | "findCurrentBatch"
            | "supersedeCurrentBatch"
            | "createPolygonBatch"
            | "savePolygonFeatures"
            | "countPolygonOverlaps"
            | "replaceBatchStats"
            | "polygonStatus"
            | "polygonPreview"
        >
{
    readonly slots: BatchSlot[] = [];
    readonly savedFeatures: PolygonFeature[] = [];
    overlaps: Array<{ layer: PolygonFeature["layer"]; pairs: number }> = [];
    savedStats: ImportBatch["stats"] | null = null;
    readonly currentMasters = new Set(["MSUBSLS", "MBS_BS2020"]);
    currentVersion: WilkerstatVersion | null = version;
    polygonBatch: ImportBatch | null = null;
    lastPreviewQuery: PolygonPreviewQuery | null = null;

    transaction<T>(work: (tx: WilkerstatTransaction) => Promise<T>): Promise<T> {
        return work({} as WilkerstatTransaction);
    }

    async findVersionByCode(): Promise<WilkerstatVersion | null> {
        return this.currentVersion;
    }

    async findCurrentBatch(input: BatchSlot): Promise<ImportBatch | null> {
        if (!this.currentMasters.has(input.dataset)) return null;
        return {
            id: `batch-${input.dataset}`,
            ...input,
            rowCount: 1,
            codeSetHash: "master-hash",
            stats: {},
            importedAt: new Date("2026-09-08T00:00:00.000Z"),
            supersededAt: null,
        };
    }

    async supersedeCurrentBatch(input: BatchSlot): Promise<void> {
        this.slots.push(input);
    }

    async createPolygonBatch(input: NewPolygonBatch): Promise<ImportBatch> {
        return {
            id: "polygon-batch-1",
            versionId: input.versionId,
            dataset: input.dataset,
            scopeCode: input.scopeCode,
            rowCount: input.rowCount,
            codeSetHash: input.codeSetHash,
            stats: input.stats,
            importedAt: new Date("2026-09-08T00:00:00.000Z"),
            supersededAt: null,
        };
    }

    async savePolygonFeatures(_batchId: string, rows: PolygonFeature[]): Promise<void> {
        this.savedFeatures.push(...rows);
    }

    async countPolygonOverlaps() {
        return this.overlaps;
    }

    async replaceBatchStats(_batchId: string, stats: ImportBatch["stats"]): Promise<void> {
        this.savedStats = stats;
    }

    async polygonStatus(): Promise<ImportBatch | null> {
        return this.polygonBatch;
    }

    async polygonPreview(input: PolygonPreviewQuery) {
        this.lastPreviewQuery = input;
        return { type: "FeatureCollection" as const, features: [] };
    }
}

describe("polygon package use cases", () => {
    test("replaces the current kabupaten package only after master prerequisites exist", async () => {
        const repository = new FakePolygonRepository();

        const result = await importPolygonPackage(repository, {
            versionCode: "2025_2",
            scopeCode: "6501",
            importedById: "admin-1",
            features,
            rowCount: features.length,
            codeSetHash: "polygon-hash",
            stats: { featureCount: 1, layers: { SUB_SLS: { count: 1, codeSetHash: "sub-sls-hash" } } },
            sourceFiles: [
                {
                    originalName: "sub-sls.geojson",
                    mimeType: "application/geo+json",
                    byteSize: 2,
                    sha256: "file-hash",
                    bytes: new Uint8Array([1, 2]),
                },
            ],
        });

        expect(result).toMatchObject({ batchId: "polygon-batch-1", versionCode: "2025.2", scopeCode: "6501" });
        expect(repository.slots).toEqual([{ versionId: "version-1", dataset: "POLYGON", scopeCode: "6501" }]);
        expect(repository.savedFeatures).toEqual(features);
        expect(repository.savedStats).toMatchObject({ warnings: [] });
    });

    test("records polygon overlaps as warnings instead of rejecting the package", async () => {
        const repository = new FakePolygonRepository();
        repository.overlaps = [{ layer: "SUB_SLS", pairs: 2 }];

        const result = await importPolygonPackage(repository, {
            versionCode: "2025.2",
            scopeCode: "6501",
            importedById: "admin-1",
            features,
            rowCount: 1,
            codeSetHash: "polygon-hash",
            stats: { featureCount: 1 },
            sourceFiles: [],
        });

        expect(result.stats.warnings).toEqual([{ kind: "overlapSUB_SLS", count: 2, sample: [] }]);
    });

    test("rejects a package when a required master batch is absent", async () => {
        const repository = new FakePolygonRepository();
        repository.currentMasters.delete("MSUBSLS");

        await expect(
            importPolygonPackage(repository, {
                versionCode: "2025.2",
                scopeCode: "6501",
                importedById: "admin-1",
                features,
                rowCount: 1,
                codeSetHash: "polygon-hash",
                stats: {},
                sourceFiles: [],
            })
        ).rejects.toMatchObject<AppError>({ code: "CONFLICT" });
    });

    test("rejects a package outside the configured kabupaten scope", async () => {
        const repository = new FakePolygonRepository();

        await expect(
            importPolygonPackage(repository, {
                versionCode: "2025.2",
                scopeCode: "6505",
                importedById: "admin-1",
                features,
                rowCount: 1,
                codeSetHash: "polygon-hash",
                stats: {},
                sourceFiles: [],
            })
        ).rejects.toMatchObject<AppError>({ code: "VALIDATION" });
    });

    test("normalizes version and layer before returning a polygon preview", async () => {
        const repository = new FakePolygonRepository();

        await expect(getPolygonPreview(repository, "2025_2", "6501", "sub_sls")).resolves.toEqual({
            type: "FeatureCollection",
            features: [],
        });
        expect(repository.lastPreviewQuery).toEqual({ versionCode: "2025.2", scopeCode: "6501", layer: "SUB_SLS" });
    });

    test("returns NOT_FOUND when the current polygon package does not exist", async () => {
        const repository = new FakePolygonRepository();

        await expect(getPolygonStatus(repository, "2025.2", "6501")).rejects.toMatchObject<AppError>({ code: "NOT_FOUND" });
    });
});
