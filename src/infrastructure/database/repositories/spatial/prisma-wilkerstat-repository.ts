import type { Prisma, PrismaClient } from "@prisma/client";
import { Buffer } from "node:buffer";
import { AppError } from "@/core/errors/app-error";
import type { JsonObject, JsonValue } from "@/core/entities/wilkerstat/types";
import type { CorrespondenceInput, MaterializeAreasInput } from "@/core/repositories/wilkerstat-repository";
import { correspondenceEntries } from "@/core/services/wilkerstat/correspondence";
import type { BatchFacts } from "@/core/services/wilkerstat/evaluate-readiness";
import type {
    BatchSlot,
    ImportBatch,
    MasterRow,
    MasterRowQuery,
    NewMasterBatch,
    NewPolygonBatch,
    NewWilkerstatVersion,
    PolygonSlot,
    PolygonFeature,
    PolygonPreviewQuery,
    SourceFile,
    WilkerstatTransaction,
    WilkerstatVersion,
    WilkerstatVersionStatus,
} from "@/core/repositories/wilkerstat-repository";
import type { VersionLifecycleRepository } from "@/core/use-cases/wilkerstat/version-lifecycle";
import { materializeAreas as persistAreas } from "./wilkerstat/materialize-areas";
import {
    countPolygonOverlaps as countOverlaps,
    polygonPreview as loadPolygonPreview,
    savePolygonFeatures as persistPolygonFeatures,
} from "./wilkerstat/polygon-features";
import { assertSnapshotUsable as assertSnapshot, finalizeProvince as finalizeProvinceGeometry } from "./wilkerstat/province-geometry";

type VersionRecord = {
    id: string;
    code: string;
    year: number;
    semester: number;
    status: string;
    legacy: boolean;
    importedAt: Date | null;
};

function toVersion(record: VersionRecord): WilkerstatVersion {
    return {
        id: record.id,
        code: record.code,
        year: record.year,
        semester: record.semester,
        status: record.status as WilkerstatVersionStatus,
        legacy: record.legacy,
        importedAt: record.importedAt,
    };
}

/** Prisma/PostGIS adapter. Its generated types do not cross the core port. */
export class PrismaWilkerstatRepository implements VersionLifecycleRepository {
    constructor(private readonly prisma: PrismaClient) {}

    async transaction<T>(work: (tx: WilkerstatTransaction) => Promise<T>): Promise<T> {
        return this.prisma.$transaction(async (tx) => work(tx as unknown as WilkerstatTransaction), {
            maxWait: 15_000,
            timeout: 15 * 60_000,
        });
    }

    async findVersionByCode(code: string, tx?: WilkerstatTransaction): Promise<WilkerstatVersion | null> {
        const record = await this.client(tx).wilkerstatVersion.findUnique({ where: { code } });
        return record ? toVersion(record) : null;
    }

    async findOpenDraft(tx?: WilkerstatTransaction): Promise<WilkerstatVersion | null> {
        const record = await this.client(tx).wilkerstatVersion.findFirst({ where: { status: "DRAFT" } });
        return record ? toVersion(record) : null;
    }

    async listVersions(): Promise<WilkerstatVersion[]> {
        const records = await this.prisma.wilkerstatVersion.findMany({
            orderBy: [{ year: "desc" }, { semester: "desc" }],
        });
        return records.map(toVersion);
    }

    async createVersion(input: NewWilkerstatVersion): Promise<WilkerstatVersion> {
        return toVersion(await this.prisma.wilkerstatVersion.create({ data: input }));
    }

    async cancelVersion(versionId: string, tx: WilkerstatTransaction): Promise<WilkerstatVersion> {
        const client = this.client(tx);
        await client.wilkerstatImportBatch.deleteMany({ where: { versionId } });
        await client.wilkerstatAreaStage.deleteMany({ where: { versionId } });
        await client.area.deleteMany({ where: { versionId } });
        return toVersion(
            await client.wilkerstatVersion.update({
                where: { id: versionId },
                data: { status: "CANCELLED" },
            })
        );
    }

    async supersedeCurrentBatch(input: BatchSlot, tx: WilkerstatTransaction): Promise<void> {
        const client = this.client(tx);
        const current = await client.wilkerstatImportBatch.findFirst({
            where: { ...input, supersededAt: null },
            select: { id: true },
        });
        if (!current) return;

        await client.wilkerstatImportBatch.update({
            where: { id: current.id },
            data: { supersededAt: new Date() },
        });
        await client.wilkerstatSourceFile.updateMany({
            where: { batchId: current.id },
            data: { bytes: null },
        });
    }

    async findCurrentBatch(input: BatchSlot, tx?: WilkerstatTransaction): Promise<ImportBatch | null> {
        const batch = await this.client(tx).wilkerstatImportBatch.findFirst({
            where: { ...input, supersededAt: null },
            include: { files: { select: { id: true, originalName: true, byteSize: true, sha256: true } } },
        });
        return batch ? toImportBatch(batch, batch.files) : null;
    }

    async createMasterBatch(input: NewMasterBatch, tx: WilkerstatTransaction): Promise<ImportBatch> {
        const client = this.client(tx);
        const batch = await client.wilkerstatImportBatch.create({
            data: {
                versionId: input.versionId,
                dataset: input.dataset,
                scopeCode: input.scopeCode,
                importedById: input.importedById,
                rowCount: input.rowCount,
                codeSetHash: input.codeSetHash,
                stats: input.stats as Prisma.InputJsonValue,
            },
        });
        await client.wilkerstatSourceFile.create({
            data: {
                batchId: batch.id,
                originalName: input.sourceFile.originalName,
                mimeType: input.sourceFile.mimeType,
                byteSize: input.sourceFile.byteSize,
                sha256: input.sourceFile.sha256,
                bytes: Buffer.from(input.sourceFile.bytes),
            },
        });
        return toImportBatch(batch);
    }

    async createPolygonBatch(input: NewPolygonBatch, tx: WilkerstatTransaction): Promise<ImportBatch> {
        const client = this.client(tx);
        const batch = await client.wilkerstatImportBatch.create({
            data: {
                versionId: input.versionId,
                dataset: input.dataset,
                scopeCode: input.scopeCode,
                importedById: input.importedById,
                rowCount: input.rowCount,
                codeSetHash: input.codeSetHash,
                stats: input.stats as Prisma.InputJsonValue,
            },
        });
        await client.wilkerstatSourceFile.createMany({
            data: input.sourceFiles.map((sourceFile) => ({
                batchId: batch.id,
                originalName: sourceFile.originalName,
                mimeType: sourceFile.mimeType,
                byteSize: sourceFile.byteSize,
                sha256: sourceFile.sha256,
                bytes: Buffer.from(sourceFile.bytes),
            })),
        });
        return toImportBatch(batch);
    }

    async saveMasterRows(batchId: string, rows: MasterRow[], tx: WilkerstatTransaction): Promise<void> {
        const client = this.client(tx);
        for (let offset = 0; offset < rows.length; offset += 500) {
            await client.wilkerstatMasterRow.createMany({
                data: rows.slice(offset, offset + 500).map((row) => ({
                    ...row,
                    batchId,
                    data: row.data as Prisma.InputJsonValue,
                })),
            });
        }
    }

    async savePolygonFeatures(batchId: string, rows: PolygonFeature[], tx: WilkerstatTransaction): Promise<void> {
        await persistPolygonFeatures(this.client(tx), batchId, rows);
    }

    async countPolygonOverlaps(batchId: string, tx: WilkerstatTransaction) {
        return countOverlaps(this.client(tx), batchId);
    }

    async replaceBatchStats(batchId: string, stats: ImportBatch["stats"], tx: WilkerstatTransaction): Promise<void> {
        await this.client(tx).wilkerstatImportBatch.update({
            where: { id: batchId },
            data: { stats: stats as Prisma.InputJsonValue },
        });
    }

    async listMasterRows(input: MasterRowQuery) {
        const batch = await this.prisma.wilkerstatImportBatch.findFirst({
            where: {
                version: { code: input.versionCode },
                dataset: input.dataset,
                scopeCode: "65",
                supersededAt: null,
            },
            select: { id: true },
        });
        if (!batch) {
            throw new AppError("NOT_FOUND", `Belum ada data ${input.dataset} untuk versi ${input.versionCode}`);
        }

        const where: Prisma.WilkerstatMasterRowWhereInput = { batchId: batch.id };
        if (input.kdkab) where.kdkab = input.kdkab;
        if (input.kdkec) where.kdkec = input.kdkec;
        if (input.kddesa) where.kddesa = input.kddesa;
        if (input.q) {
            where.OR = [
                { code: { contains: input.q } },
                { name: { contains: input.q, mode: "insensitive" } },
            ];
        }
        const [total, rows] = await Promise.all([
            this.prisma.wilkerstatMasterRow.count({ where }),
            this.prisma.wilkerstatMasterRow.findMany({
                where,
                orderBy: { code: "asc" },
                skip: (input.page - 1) * input.pageSize,
                take: input.pageSize,
            }),
        ]);
        return {
            batchId: batch.id,
            dataset: input.dataset,
            page: input.page,
            pageSize: input.pageSize,
            total,
            rows: rows.map((row) => ({ ...row, data: row.data as MasterRow["data"] })),
        };
    }

    async findSourceFile(batchId: string, fileId: string): Promise<SourceFile | null> {
        const file = await this.prisma.wilkerstatSourceFile.findFirst({
            where: { id: fileId, batchId },
            include: { batch: { select: { dataset: true, scopeCode: true, version: { select: { code: true } } } } },
        });
        if (!file) return null;
        const extension = file.originalName.toLowerCase().endsWith(".geojson") ? "geojson" : "xlsx";
        return {
            id: file.id,
            originalName: file.originalName,
            mimeType: file.mimeType,
            byteSize: file.byteSize,
            sha256: file.sha256,
            bytes: file.bytes ? new Uint8Array(file.bytes) : null,
            fileName: `${file.batch.dataset.toLowerCase()}_${file.batch.version.code.replace(".", "_")}_${file.batch.scopeCode}.${extension}`,
        };
    }

    async listBatches(input: BatchSlot): Promise<ImportBatch[]> {
        const batches = await this.prisma.wilkerstatImportBatch.findMany({
            where: input,
            orderBy: { importedAt: "desc" },
            include: {
                files: {
                    select: { id: true, originalName: true, byteSize: true, sha256: true },
                },
            },
        });
        return batches.map((batch) => toImportBatch(batch, batch.files));
    }

    async tryAcquireLock(tx: WilkerstatTransaction): Promise<boolean> {
        const rows = await this.client(tx).$queryRaw<Array<{ locked: boolean }>>`
            SELECT pg_try_advisory_xact_lock(hashtext('sigura:wilkerstat-import')) AS locked`;
        return rows[0]?.locked === true;
    }

    async listReadinessBatches(versionId: string): Promise<BatchFacts[]> {
        const batches = await this.prisma.wilkerstatImportBatch.findMany({
            where: { versionId, supersededAt: null },
        });
        return batches.map((batch) => ({
            id: batch.id,
            dataset: batch.dataset,
            scopeCode: batch.scopeCode,
            rowCount: batch.rowCount,
            codeSetHash: batch.codeSetHash,
            importedAt: batch.importedAt,
            stats: batch.stats as JsonValue,
        }));
    }

    async listCurrentMasterRows(versionId: string, dataset: ImportBatch["dataset"], tx: WilkerstatTransaction) {
        const rows = await this.client(tx).wilkerstatMasterRow.findMany({
            where: { batch: { versionId, dataset, supersededAt: null } },
            select: { code: true, name: true, data: true },
            orderBy: { code: "asc" },
        });
        return rows.map((row) => ({ code: row.code, name: row.name, data: (row.data ?? {}) as JsonObject }));
    }

    async materializeAreas(input: MaterializeAreasInput, tx: WilkerstatTransaction) {
        return persistAreas(this.client(tx), input.versionId, input.areas);
    }

    async finalizeProvince(versionId: string, tx: WilkerstatTransaction): Promise<void> {
        await finalizeProvinceGeometry(this.client(tx), versionId);
    }

    async writeCorrespondences(input: CorrespondenceInput, tx: WilkerstatTransaction): Promise<number> {
        const rows = await this.listCurrentMasterRows(input.versionId, "HIRARKI_SLS", tx);
        const entries = correspondenceEntries(rows, input.versionId, input.versionCode, input.fromVersionId);
        const client = this.client(tx);
        await client.areaCorrespondence.deleteMany({ where: { toVersionId: input.versionId } });
        for (let offset = 0; offset < entries.length; offset += 500) {
            await client.areaCorrespondence.createMany({ data: entries.slice(offset, offset + 500) });
        }
        return entries.length;
    }

    async activateVersion(versionId: string, tx: WilkerstatTransaction): Promise<void> {
        await this.client(tx).wilkerstatVersion.update({
            where: { id: versionId },
            data: { status: "ACTIVE", importedAt: new Date() },
        });
    }

    async restoreActiveVersion(versionId: string, tx: WilkerstatTransaction): Promise<void> {
        await this.client(tx).wilkerstatVersion.update({
            where: { id: versionId },
            data: { status: "ACTIVE" },
        });
    }

    async archiveActiveVersion(tx: WilkerstatTransaction): Promise<WilkerstatVersion | null> {
        const client = this.client(tx);
        const active = await client.wilkerstatVersion.findFirst({ where: { status: "ACTIVE" } });
        if (!active) return null;
        await client.wilkerstatVersion.update({ where: { id: active.id }, data: { status: "ARCHIVED" } });
        return toVersion({ ...active, status: "ARCHIVED" });
    }

    async assertSnapshotUsable(versionId: string, code: string, legacy: boolean, tx: WilkerstatTransaction) {
        await assertSnapshot(this.client(tx), versionId, code, legacy);
    }

    async polygonStatus(input: PolygonSlot): Promise<ImportBatch | null> {
        const batch = await this.prisma.wilkerstatImportBatch.findFirst({
            where: {
                version: { code: input.versionCode },
                dataset: "POLYGON",
                scopeCode: input.scopeCode,
                supersededAt: null,
            },
            include: { files: { select: { id: true, originalName: true, byteSize: true, sha256: true } } },
        });
        return batch ? toImportBatch(batch, batch.files) : null;
    }

    async polygonPreview(input: PolygonPreviewQuery) {
        const batch = await this.prisma.wilkerstatImportBatch.findFirst({
            where: {
                version: { code: input.versionCode },
                dataset: "POLYGON",
                scopeCode: input.scopeCode,
                supersededAt: null,
            },
            select: { id: true },
        });
        if (!batch) {
            throw new AppError("NOT_FOUND", `Belum ada paket polygon ${input.scopeCode} untuk versi ${input.versionCode}`);
        }
        return loadPolygonPreview(this.prisma, batch.id, input.layer);
    }

    private client(tx?: WilkerstatTransaction): Prisma.TransactionClient | PrismaClient {
        return tx ? (tx as unknown as Prisma.TransactionClient) : this.prisma;
    }
}

function toImportBatch(
    batch: Omit<ImportBatch, "dataset" | "stats" | "files"> & { dataset: string; stats: unknown },
    files?: ImportBatch["files"]
): ImportBatch {
    return {
        id: batch.id,
        versionId: batch.versionId,
        dataset: batch.dataset as ImportBatch["dataset"],
        scopeCode: batch.scopeCode,
        rowCount: batch.rowCount,
        codeSetHash: batch.codeSetHash,
        stats: batch.stats as ImportBatch["stats"],
        importedAt: batch.importedAt,
        supersededAt: batch.supersededAt,
        ...(files ? { files } : {}),
    };
}
