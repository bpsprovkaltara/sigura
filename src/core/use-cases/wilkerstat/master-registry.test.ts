import { describe, expect, test } from "bun:test";
import { AppError } from "@/core/errors/app-error";
import type {
    BatchSlot,
    ImportBatch,
    MasterRow,
    MasterRowQuery,
    MasterRowsPage,
    NewMasterBatch,
    SourceFile,
    WilkerstatRepository,
    WilkerstatTransaction,
    WilkerstatVersion,
} from "@/core/repositories/wilkerstat-repository";
import {
    downloadSourceFile,
    importMaster,
    listMasterBatches,
    listMasterRows,
} from "./master-registry";

const rows: MasterRow[] = [
    {
        code: "6501010001",
        kdkab: "6501",
        kdkec: "6501010",
        kddesa: "6501010001",
        name: "Contoh",
        data: { semester: "2025.2" },
    },
];

class FakeRegistryRepository
    implements
        Pick<
            WilkerstatRepository,
            | "transaction"
            | "findVersionByCode"
            | "supersedeCurrentBatch"
            | "createMasterBatch"
            | "saveMasterRows"
            | "listMasterRows"
            | "listBatches"
            | "findSourceFile"
            | "findCurrentBatch"
        >
{
    readonly versions: WilkerstatVersion[] = [
        {
            id: "version-1",
            code: "2025.2",
            year: 2025,
            semester: 2,
            status: "DRAFT",
            legacy: false,
            importedAt: null,
        },
    ];
    readonly slots: BatchSlot[] = [];
    readonly savedRows: MasterRow[] = [];
    sourceFile: SourceFile | null = null;
    lastRowQuery: MasterRowQuery | null = null;
    currentBatch: ImportBatch | null = null;

    transaction<T>(work: (tx: WilkerstatTransaction) => Promise<T>): Promise<T> {
        return work({} as WilkerstatTransaction);
    }

    async findVersionByCode(code: string): Promise<WilkerstatVersion | null> {
        return this.versions.find((version) => version.code === code) ?? null;
    }

    async supersedeCurrentBatch(input: BatchSlot): Promise<void> {
        this.slots.push(input);
    }

    async createMasterBatch(input: NewMasterBatch): Promise<ImportBatch> {
        return {
            id: "batch-2",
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

    async saveMasterRows(_batchId: string, input: MasterRow[]): Promise<void> {
        this.savedRows.push(...input);
    }

    async listMasterRows(input: MasterRowQuery): Promise<MasterRowsPage> {
        this.lastRowQuery = input;
        return { batchId: "batch-2", dataset: "MFD", page: 1, pageSize: 50, total: 1, rows };
    }

    async listBatches(): Promise<ImportBatch[]> {
        return [];
    }

    async findSourceFile(): Promise<SourceFile | null> {
        return this.sourceFile;
    }

    async findCurrentBatch(): Promise<ImportBatch | null> {
        return this.currentBatch;
    }
}

describe("master registry use cases", () => {
    test("reimport supersedes the active slot before saving the replacement batch", async () => {
        const repository = new FakeRegistryRepository();

        const result = await importMaster(repository, {
            versionCode: "2025_2",
            dataset: "mfd",
            importedById: "admin-1",
            rows,
            rowCount: rows.length,
            codeSetHash: "hash-1",
            stats: { rowCount: 1 },
            sourceFile: {
                originalName: "mfd.xlsx",
                mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                byteSize: 4,
                sha256: "sha-1",
                bytes: new Uint8Array([1, 2, 3, 4]),
            },
        });

        expect(result).toMatchObject({ batchId: "batch-2", versionCode: "2025.2", dataset: "MFD", rowCount: 1 });
        expect(repository.slots).toEqual([{ versionId: "version-1", dataset: "MFD", scopeCode: "65" }]);
        expect(repository.savedRows).toEqual(rows);
    });

    test("repeat of the applied file hash reports already applied without a new batch", async () => {
        const repository = new FakeRegistryRepository();
        repository.currentBatch = {
            id: "batch-1",
            versionId: "version-1",
            dataset: "MFD",
            scopeCode: "65",
            rowCount: 1,
            codeSetHash: "hash-1",
            stats: { rowCount: 1 },
            importedAt: new Date("2026-09-01T00:00:00.000Z"),
            supersededAt: null,
            files: [{ id: "file-1", originalName: "mfd.xlsx", byteSize: 4, sha256: "sha-1" }],
        };

        const result = await importMaster(repository, {
            versionCode: "2025.2",
            dataset: "mfd",
            importedById: "admin-1",
            rows,
            rowCount: rows.length,
            codeSetHash: "hash-1",
            stats: { rowCount: 1 },
            sourceFile: {
                originalName: "mfd.xlsx",
                mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                byteSize: 4,
                sha256: "sha-1",
                bytes: new Uint8Array([1, 2, 3, 4]),
            },
        });

        expect(result).toEqual({
            alreadyApplied: true,
            batchId: "batch-1",
            versionCode: "2025.2",
            dataset: "MFD",
            rowCount: 1,
            stats: { rowCount: 1 },
        });
        expect(repository.slots).toEqual([]);
        expect(repository.savedRows).toEqual([]);
    });

    test("current batch without source hashes fails closed without superseding", async () => {
        const repository = new FakeRegistryRepository();
        repository.currentBatch = {
            id: "batch-1",
            versionId: "version-1",
            dataset: "MFD",
            scopeCode: "65",
            rowCount: 1,
            codeSetHash: "hash-1",
            stats: { rowCount: 1 },
            importedAt: new Date("2026-09-01T00:00:00.000Z"),
            supersededAt: null,
        };

        await expect(
            importMaster(repository, {
                versionCode: "2025.2",
                dataset: "mfd",
                importedById: "admin-1",
                rows,
                rowCount: rows.length,
                codeSetHash: "hash-1",
                stats: { rowCount: 1 },
                sourceFile: {
                    originalName: "mfd.xlsx",
                    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    byteSize: 4,
                    sha256: "sha-1",
                    bytes: new Uint8Array([1, 2, 3, 4]),
                },
            }),
        ).rejects.toMatchObject<AppError>({
            code: "CONFLICT",
            message: "Batch master aktif tidak memiliki hash file sumber — impor dihentikan",
        });
        expect(repository.slots).toEqual([]);
        expect(repository.savedRows).toEqual([]);
    });

    test("rejects an import into a version that is not a draft", async () => {
        const repository = new FakeRegistryRepository();
        repository.versions[0] = { ...repository.versions[0], status: "ACTIVE" };

        await expect(
            importMaster(repository, {
                versionCode: "2025.2",
                dataset: "mfd",
                importedById: "admin-1",
                rows,
                rowCount: 1,
                codeSetHash: "hash-1",
                stats: {},
                sourceFile: {
                    originalName: "mfd.xlsx",
                    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    byteSize: 4,
                    sha256: "sha-1",
                    bytes: new Uint8Array([1]),
                },
            })
        ).rejects.toMatchObject<AppError>({ code: "CONFLICT" });
    });

    test("normalizes pagination before listing the current master batch", async () => {
        const repository = new FakeRegistryRepository();

        const result = await listMasterRows(repository, "2025_2", "mfd", { page: 0, pageSize: 999, q: "  desa  " });

        expect(result.total).toBe(1);
        expect(repository.lastRowQuery).toMatchObject({
            versionCode: "2025.2",
            dataset: "MFD",
            page: 1,
            pageSize: 200,
            q: "desa",
        });
    });

    test("returns GONE when the source bytes of a superseded batch were cleared", async () => {
        const repository = new FakeRegistryRepository();
        repository.sourceFile = {
            id: "file-1",
            originalName: "mfd.xlsx",
            mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            byteSize: 4,
            sha256: "sha-1",
            bytes: null,
            fileName: "mfd_2025_2_65.xlsx",
        };

        await expect(downloadSourceFile(repository, "batch-1", "file-1")).rejects.toMatchObject<AppError>({ code: "GONE" });
    });

    test("returns batch history for a known version and master dataset", async () => {
        const repository = new FakeRegistryRepository();

        await expect(listMasterBatches(repository, "2025_2", "mfd")).resolves.toEqual([]);
    });
});
