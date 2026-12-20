import { describe, expect, test, vi } from "bun:test";
import { PrismaWilkerstatRepository } from "./prisma-wilkerstat-repository";

describe("PrismaWilkerstatRepository", () => {
    test("menerjemahkan version record Prisma tanpa membocorkan enum ke core", async () => {
        const prisma = {
            wilkerstatVersion: {
                findFirst: async () => ({
                    id: "version-1",
                    code: "2025.2",
                    year: 2025,
                    semester: 2,
                    status: "DRAFT",
                    legacy: false,
                    importedAt: null,
                }),
            },
        };

        const repository = new PrismaWilkerstatRepository(prisma as never);

        await expect(repository.findOpenDraft()).resolves.toEqual({
            id: "version-1",
            code: "2025.2",
            year: 2025,
            semester: 2,
            status: "DRAFT",
            legacy: false,
            importedAt: null,
        });
    });

    test("menjalankan cancel bersama penghapusan snapshot dalam satu transaksi", async () => {
        const update = vi.fn(async () => ({
            id: "version-1",
            code: "2025.2",
            year: 2025,
            semester: 2,
            status: "CANCELLED",
            legacy: false,
            importedAt: null,
        }));
        const transactionClient = {
            wilkerstatImportBatch: { deleteMany: vi.fn(async () => ({ count: 0 })) },
            wilkerstatAreaStage: { deleteMany: vi.fn(async () => ({ count: 0 })) },
            area: { deleteMany: vi.fn(async () => ({ count: 0 })) },
            wilkerstatVersion: { update },
        };
        const prisma = {
            $transaction: vi.fn((work: (tx: typeof transactionClient) => Promise<unknown>) => work(transactionClient)),
        };
        const repository = new PrismaWilkerstatRepository(prisma as never);

        await expect(
            repository.transaction((tx) => repository.cancelVersion("version-1", tx))
        ).resolves.toMatchObject({ status: "CANCELLED" });

        expect(transactionClient.wilkerstatImportBatch.deleteMany).toHaveBeenCalledWith({ where: { versionId: "version-1" } });
        expect(transactionClient.wilkerstatAreaStage.deleteMany).toHaveBeenCalledWith({ where: { versionId: "version-1" } });
        expect(transactionClient.area.deleteMany).toHaveBeenCalledWith({ where: { versionId: "version-1" } });
        expect(update).toHaveBeenCalledWith({ where: { id: "version-1" }, data: { status: "CANCELLED" } });
    });

    test("meneruskan lifecycle query ke client root ketika tidak ada konteks transaksi", async () => {
        const version = {
            id: "version-1",
            code: "2025.2",
            year: 2025,
            semester: 2,
            status: "DRAFT",
            legacy: false,
            importedAt: null,
        };
        const prisma = {
            wilkerstatVersion: {
                findUnique: vi.fn(async () => version),
                findFirst: vi.fn(async () => null),
                findMany: vi.fn(async () => [version]),
                create: vi.fn(async () => version),
            },
        };
        const repository = new PrismaWilkerstatRepository(prisma as never);

        await expect(repository.findVersionByCode("2025.2")).resolves.toMatchObject({ id: "version-1" });
        await expect(repository.findOpenDraft()).resolves.toBeNull();
        await expect(repository.listVersions()).resolves.toHaveLength(1);
        await expect(repository.createVersion({ code: "2025.2", year: 2025, semester: 2 })).resolves.toMatchObject({ id: "version-1" });
        expect(prisma.wilkerstatVersion.findUnique).toHaveBeenCalledWith({ where: { code: "2025.2" } });
        expect(prisma.wilkerstatVersion.findFirst).toHaveBeenCalledWith({ where: { status: "DRAFT" } });
        expect(prisma.wilkerstatVersion.findMany).toHaveBeenCalledWith({ orderBy: [{ year: "desc" }, { semester: "desc" }] });
    });

    test("membuat batch master beserta source file melalui transaction client", async () => {
        const createBatch = vi.fn(async () => ({
            id: "batch-1",
            versionId: "version-1",
            dataset: "MFD",
            scopeCode: "65",
            rowCount: 1,
            codeSetHash: "hash-1",
            stats: { rowCount: 1 },
            importedAt: new Date("2026-09-08T00:00:00.000Z"),
            supersededAt: null,
        }));
        const createFile = vi.fn(async () => ({ id: "file-1" }));
        const transactionClient = {
            wilkerstatImportBatch: { create: createBatch },
            wilkerstatSourceFile: { create: createFile },
        };
        const repository = new PrismaWilkerstatRepository({} as never);

        await expect(
            repository.createMasterBatch(
                {
                    versionId: "version-1",
                    dataset: "MFD",
                    scopeCode: "65",
                    importedById: "admin-1",
                    rowCount: 1,
                    codeSetHash: "hash-1",
                    stats: { rowCount: 1 },
                    sourceFile: {
                        originalName: "mfd.xlsx",
                        mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        byteSize: 4,
                        sha256: "sha-1",
                        bytes: new Uint8Array([1, 2, 3, 4]),
                    },
                },
                transactionClient as never
            )
        ).resolves.toMatchObject({ id: "batch-1" });

        expect(createBatch).toHaveBeenCalledWith({
            data: expect.objectContaining({ versionId: "version-1", dataset: "MFD", scopeCode: "65", importedById: "admin-1" }),
        });
        expect(createFile).toHaveBeenCalledWith({
            data: expect.objectContaining({ batchId: "batch-1", originalName: "mfd.xlsx", bytes: expect.any(Uint8Array) }),
        });
    });

    test("supersedes the current batch and clears only its source bytes", async () => {
        const update = vi.fn(async () => ({}));
        const updateMany = vi.fn(async () => ({ count: 1 }));
        const transactionClient = {
            wilkerstatImportBatch: {
                findFirst: vi.fn(async () => ({ id: "batch-old" })),
                update,
            },
            wilkerstatSourceFile: { updateMany },
        };
        const repository = new PrismaWilkerstatRepository({} as never);

        await repository.supersedeCurrentBatch(
            { versionId: "version-1", dataset: "MFD", scopeCode: "65" },
            transactionClient as never
        );

        expect(update).toHaveBeenCalledWith({ where: { id: "batch-old" }, data: { supersededAt: expect.any(Date) } });
        expect(updateMany).toHaveBeenCalledWith({ where: { batchId: "batch-old" }, data: { bytes: null } });
    });

    test("queries only the current batch when listing master rows", async () => {
        const prisma = {
            wilkerstatImportBatch: {
                findFirst: vi.fn(async () => ({ id: "batch-current" })),
            },
            wilkerstatMasterRow: {
                count: vi.fn(async () => 1),
                findMany: vi.fn(async () => [
                    {
                        code: "6501010001",
                        kdkab: "6501",
                        kdkec: "6501010",
                        kddesa: "6501010001",
                        name: "Contoh",
                        data: { semester: "2025.2" },
                    },
                ]),
            },
        };
        const repository = new PrismaWilkerstatRepository(prisma as never);

        await expect(
            repository.listMasterRows({ versionCode: "2025.2", dataset: "MFD", page: 2, pageSize: 50, q: "contoh" })
        ).resolves.toMatchObject({ batchId: "batch-current", total: 1, page: 2, pageSize: 50 });

        expect(prisma.wilkerstatImportBatch.findFirst).toHaveBeenCalledWith({
            where: { version: { code: "2025.2" }, dataset: "MFD", scopeCode: "65", supersededAt: null },
            select: { id: true },
        });
        expect(prisma.wilkerstatMasterRow.findMany).toHaveBeenCalledWith(
            expect.objectContaining({ skip: 50, take: 50, orderBy: { code: "asc" } })
        );
    });

    test("returns source bytes only for the requested batch and file", async () => {
        const prisma = {
            wilkerstatSourceFile: {
                findFirst: vi.fn(async () => ({
                    id: "file-1",
                    originalName: "mfd.xlsx",
                    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    byteSize: 4,
                    sha256: "sha-1",
                    bytes: Buffer.from([1, 2, 3, 4]),
                    batch: { dataset: "MFD", scopeCode: "65", version: { code: "2025.2" } },
                })),
            },
        };
        const repository = new PrismaWilkerstatRepository(prisma as never);

        await expect(repository.findSourceFile("batch-1", "file-1")).resolves.toMatchObject({
            fileName: "mfd_2025_2_65.xlsx",
            bytes: expect.any(Uint8Array),
        });

        expect(prisma.wilkerstatSourceFile.findFirst).toHaveBeenCalledWith(
            expect.objectContaining({ where: { id: "file-1", batchId: "batch-1" } })
        );
    });

    test("keeps superseded batch metadata while listing the audit history", async () => {
        const prisma = {
            wilkerstatImportBatch: {
                findMany: vi.fn(async () => [
                    {
                        id: "batch-old",
                        versionId: "version-1",
                        dataset: "MFD",
                        scopeCode: "65",
                        rowCount: 1,
                        codeSetHash: "hash-1",
                        stats: { rowCount: 1 },
                        importedAt: new Date("2026-09-01T00:00:00.000Z"),
                        supersededAt: new Date("2026-09-08T00:00:00.000Z"),
                        files: [{ id: "file-1", originalName: "mfd.xlsx", byteSize: 4, sha256: "sha-1" }],
                    },
                ]),
            },
        };
        const repository = new PrismaWilkerstatRepository(prisma as never);

        await expect(repository.listBatches({ versionId: "version-1", dataset: "MFD", scopeCode: "65" })).resolves.toMatchObject([
            { id: "batch-old", files: [{ id: "file-1", originalName: "mfd.xlsx" }] },
        ]);

        expect(prisma.wilkerstatImportBatch.findMany).toHaveBeenCalledWith(
            expect.objectContaining({ where: { versionId: "version-1", dataset: "MFD", scopeCode: "65" }, orderBy: { importedAt: "desc" } })
        );
    });

    test("creates a polygon batch with every source file inside the transaction", async () => {
        const createBatch = vi.fn(async () => ({
            id: "polygon-batch-1",
            versionId: "version-1",
            dataset: "POLYGON",
            scopeCode: "6501",
            rowCount: 1,
            codeSetHash: "polygon-hash",
            stats: { featureCount: 1 },
            importedAt: new Date("2026-09-08T00:00:00.000Z"),
            supersededAt: null,
        }));
        const createMany = vi.fn(async () => ({ count: 2 }));
        const repository = new PrismaWilkerstatRepository({} as never);

        await expect(
            repository.createPolygonBatch(
                {
                    versionId: "version-1",
                    dataset: "POLYGON",
                    scopeCode: "6501",
                    importedById: "admin-1",
                    rowCount: 1,
                    codeSetHash: "polygon-hash",
                    stats: { featureCount: 1 },
                    sourceFiles: [
                        { originalName: "sub-sls.geojson", mimeType: "application/geo+json", byteSize: 1, sha256: "one", bytes: new Uint8Array([1]) },
                        { originalName: "bs2020.geojson", mimeType: "application/geo+json", byteSize: 1, sha256: "two", bytes: new Uint8Array([2]) },
                    ],
                },
                { wilkerstatImportBatch: { create: createBatch }, wilkerstatSourceFile: { createMany } } as never
            )
        ).resolves.toMatchObject({ id: "polygon-batch-1", dataset: "POLYGON" });

        expect(createMany).toHaveBeenCalledWith({
            data: expect.arrayContaining([expect.objectContaining({ batchId: "polygon-batch-1", originalName: "sub-sls.geojson" })]),
        });
    });

    test("finds only the unsuperseded polygon package and exposes its metadata", async () => {
        const prisma = {
            wilkerstatImportBatch: {
                findFirst: vi.fn(async () => ({
                    id: "polygon-batch-1",
                    versionId: "version-1",
                    dataset: "POLYGON",
                    scopeCode: "6501",
                    rowCount: 1,
                    codeSetHash: "polygon-hash",
                    stats: { featureCount: 1 },
                    importedAt: new Date("2026-09-08T00:00:00.000Z"),
                    supersededAt: null,
                    files: [{ id: "file-1", originalName: "sub-sls.geojson", byteSize: 1, sha256: "one" }],
                })),
            },
        };
        const repository = new PrismaWilkerstatRepository(prisma as never);

        await expect(repository.polygonStatus({ versionCode: "2025.2", scopeCode: "6501" })).resolves.toMatchObject({
            id: "polygon-batch-1",
            files: [{ id: "file-1" }],
        });
        expect(prisma.wilkerstatImportBatch.findFirst).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { version: { code: "2025.2" }, dataset: "POLYGON", scopeCode: "6501", supersededAt: null },
            })
        );
    });

    test("persists polygon features through the transaction-owned spatial client", async () => {
        const createMany = vi.fn(async () => ({ count: 1 }));
        const executeRaw = vi.fn(async () => 1);
        const queryRaw = vi.fn(async () => []);
        const repository = new PrismaWilkerstatRepository({} as never);

        await repository.savePolygonFeatures(
            "polygon-batch-1",
            [{ layer: "SUB_SLS", code: "6501010001000101", properties: {}, geometry: { type: "Polygon", coordinates: [] } }],
            { wilkerstatPolygonFeature: { createMany }, $executeRaw: executeRaw, $queryRaw: queryRaw } as never
        );

        expect(createMany).toHaveBeenCalledWith(
            expect.objectContaining({ data: [expect.objectContaining({ batchId: "polygon-batch-1", layer: "SUB_SLS" })] })
        );
    });

    test("loads a preview only from the current polygon batch", async () => {
        const prisma = {
            wilkerstatImportBatch: { findFirst: vi.fn(async () => ({ id: "polygon-batch-1" })) },
            $queryRaw: vi.fn(async () => [{ collection: { type: "FeatureCollection", features: [] } }]),
        };
        const repository = new PrismaWilkerstatRepository(prisma as never);

        await expect(repository.polygonPreview({ versionCode: "2025.2", scopeCode: "6501", layer: "SUB_SLS" })).resolves.toEqual({
            type: "FeatureCollection",
            features: [],
        });
        expect(prisma.wilkerstatImportBatch.findFirst).toHaveBeenCalledWith({
            where: { version: { code: "2025.2" }, dataset: "POLYGON", scopeCode: "6501", supersededAt: null },
            select: { id: true },
        });
    });
});
