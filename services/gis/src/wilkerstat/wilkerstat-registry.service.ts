import {
    BadRequestException,
    ConflictException,
    GoneException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import { Prisma, WilkerstatDataset, WilkerstatVersion } from "@prisma/client";
import { createHash } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import { MasterDatasetSpec, resolveMasterDataset } from "./wilkerstat-datasets";
import { WilkerstatMasterParser } from "./wilkerstat-master.parser";
import { parseVersionCode, WilkerstatVersionCode } from "./wilkerstat-version-code";

const ROW_BATCH_SIZE = 500;
const REGISTRY_TRANSACTION_OPTIONS = { maxWait: 15_000, timeout: 120_000 } as const;
const MAX_PAGE_SIZE = 200;

export const PROVINCE_SCOPE = "65";

export interface UploadedFile {
    buffer: Buffer;
    originalname: string;
    mimetype?: string;
}

export interface MasterRowQuery {
    page?: number;
    pageSize?: number;
    q?: string;
    kdkab?: string;
    kdkec?: string;
    kddesa?: string;
}

@Injectable()
export class WilkerstatRegistryService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly parser: WilkerstatMasterParser
    ) {}

    async importMaster(
        rawVersionCode: string,
        rawDataset: string,
        file: UploadedFile | undefined,
        userId: string
    ) {
        if (!file?.buffer?.length) {
            throw new BadRequestException("File master wajib diunggah");
        }
        const spec = resolveMasterDataset(rawDataset);
        const version = parseVersionCode(rawVersionCode);
        const parsed = this.parser.parse(file.buffer, spec, version);

        try {
            return await this.prisma.$transaction(async (tx) => {
                const record = await this.requireDraftVersion(tx, version);
                await supersedeCurrentBatch(tx, record.id, spec.dataset, PROVINCE_SCOPE);

                const batch = await tx.wilkerstatImportBatch.create({
                    data: {
                        versionId: record.id,
                        dataset: spec.dataset,
                        scopeCode: PROVINCE_SCOPE,
                        rowCount: parsed.rowCount,
                        codeSetHash: parsed.codeSetHash,
                        stats: parsed.stats,
                        importedById: userId,
                    },
                });

                await tx.wilkerstatSourceFile.create({
                    data: {
                        batchId: batch.id,
                        originalName: file.originalname,
                        mimeType:
                            file.mimetype ??
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        byteSize: file.buffer.length,
                        sha256: createHash("sha256").update(file.buffer).digest("hex"),
                        bytes: file.buffer,
                    },
                });

                for (let offset = 0; offset < parsed.rows.length; offset += ROW_BATCH_SIZE) {
                    await tx.wilkerstatMasterRow.createMany({
                        data: parsed.rows
                            .slice(offset, offset + ROW_BATCH_SIZE)
                            .map((row) => ({ ...row, batchId: batch.id })),
                    });
                }

                return {
                    batchId: batch.id,
                    versionCode: record.code,
                    dataset: spec.dataset,
                    rowCount: parsed.rowCount,
                    stats: parsed.stats,
                };
            }, REGISTRY_TRANSACTION_OPTIONS);
        } catch (error) {
            throw mapSlotConflict(error, spec);
        }
    }

    async listRows(rawVersionCode: string, rawDataset: string, query: MasterRowQuery) {
        const spec = resolveMasterDataset(rawDataset);
        const batch = await this.requireCurrentBatch(rawVersionCode, spec.dataset, PROVINCE_SCOPE);

        const page = Math.max(1, Number(query.page) || 1);
        const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(query.pageSize) || 50));
        const where: Prisma.WilkerstatMasterRowWhereInput = { batchId: batch.id };
        if (query.kdkab) where.kdkab = query.kdkab;
        if (query.kdkec) where.kdkec = query.kdkec;
        if (query.kddesa) where.kddesa = query.kddesa;
        if (query.q?.trim()) {
            const term = query.q.trim();
            where.OR = [
                { code: { contains: term } },
                { name: { contains: term, mode: "insensitive" } },
            ];
        }

        const [total, rows] = await Promise.all([
            this.prisma.wilkerstatMasterRow.count({ where }),
            this.prisma.wilkerstatMasterRow.findMany({
                where,
                orderBy: { code: "asc" },
                skip: (page - 1) * pageSize,
                take: pageSize,
            }),
        ]);

        return { batchId: batch.id, dataset: spec.dataset, page, pageSize, total, rows };
    }

    async listBatches(rawVersionCode: string, rawDataset: string) {
        const spec = resolveMasterDataset(rawDataset);
        const version = parseVersionCode(rawVersionCode);
        const batches = await this.prisma.wilkerstatImportBatch.findMany({
            where: { version: { code: version.code }, dataset: spec.dataset },
            orderBy: { importedAt: "desc" },
            include: {
                files: {
                    select: {
                        id: true,
                        originalName: true,
                        byteSize: true,
                        sha256: true,
                        mimeType: true,
                        // `bytes` sengaja tidak diambil — batch lama sudah
                        // dikosongkan dan payloadnya tidak boleh ikut listing.
                    },
                },
            },
        });
        return batches.map(({ files, ...batch }) => ({
            ...batch,
            current: batch.supersededAt === null,
            files: files.map((file) => ({ ...file, available: batch.supersededAt === null })),
        }));
    }

    async downloadFile(batchId: string, fileId: string) {
        const file = await this.prisma.wilkerstatSourceFile.findFirst({
            where: { id: fileId, batchId },
            include: { batch: { select: { dataset: true, scopeCode: true, version: { select: { code: true } } } } },
        });
        if (!file) {
            throw new NotFoundException("File sumber tidak ditemukan");
        }
        if (!file.bytes) {
            throw new GoneException(
                "File sumber batch ini sudah dikosongkan setelah disupersede — metadata tetap tersimpan"
            );
        }
        return {
            bytes: Buffer.from(file.bytes),
            mimeType: file.mimeType,
            // Nama unduhan dibangun dari data terkontrol, tidak pernah
            // menggemakan nama unggahan pengguna.
            fileName: buildDownloadName(file.batch.version.code, file.batch.dataset, file.batch.scopeCode, file.originalName),
        };
    }

    private async requireDraftVersion(
        tx: Prisma.TransactionClient,
        version: WilkerstatVersionCode
    ): Promise<WilkerstatVersion> {
        const record = await tx.wilkerstatVersion.findUnique({ where: { code: version.code } });
        if (!record) {
            throw new NotFoundException(
                `Versi ${version.code} belum dibuat — buat versi lebih dulu sebelum mengimpor master`
            );
        }
        if (record.status !== "DRAFT") {
            throw new ConflictException(
                `Versi ${version.code} berstatus ${record.status}, hanya versi DRAFT yang bisa diimpor`
            );
        }
        return record;
    }

    private async requireCurrentBatch(
        rawVersionCode: string,
        dataset: WilkerstatDataset,
        scopeCode: string
    ) {
        const version = parseVersionCode(rawVersionCode);
        const batch = await this.prisma.wilkerstatImportBatch.findFirst({
            where: { version: { code: version.code }, dataset, scopeCode, supersededAt: null },
        });
        if (!batch) {
            throw new NotFoundException(
                `Belum ada data ${dataset} untuk versi ${version.code}`
            );
        }
        return batch;
    }
}

/**
 * Menandai batch lama sebagai disupersede dan mengosongkan binary-nya.
 * Metadata (nama, ukuran, sha256) tetap tinggal untuk audit; hanya bytes yang
 * dilepas supaya database tidak menumpuk salinan file yang tidak dipakai.
 */
export async function supersedeCurrentBatch(
    tx: Prisma.TransactionClient,
    versionId: string,
    dataset: WilkerstatDataset,
    scopeCode: string
): Promise<void> {
    const current = await tx.wilkerstatImportBatch.findFirst({
        where: { versionId, dataset, scopeCode, supersededAt: null },
        select: { id: true },
    });
    if (!current) {
        return;
    }
    await tx.wilkerstatImportBatch.update({
        where: { id: current.id },
        data: { supersededAt: new Date() },
    });
    await tx.wilkerstatSourceFile.updateMany({
        where: { batchId: current.id },
        data: { bytes: null },
    });
}

function buildDownloadName(
    versionCode: string,
    dataset: WilkerstatDataset,
    scopeCode: string,
    originalName: string
): string {
    const extension = originalName.toLowerCase().endsWith(".geojson") ? "geojson" : "xlsx";
    return `${dataset.toLowerCase()}_${versionCode.replace(".", "_")}_${scopeCode}.${extension}`;
}

/**
 * Prisma melaporkan pelanggaran unique lewat daftar kolomnya, bukan nama
 * index — jadi pencocokan harus ke tuple slot, bukan ke
 * "wilkerstat_batch_current_slot".
 */
export function isSlotConflict(error: unknown): boolean {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
        return false;
    }
    const target = String(error.meta?.target ?? "");
    return target.includes("scopeCode") && target.includes("dataset");
}

function mapSlotConflict(error: unknown, spec: MasterDatasetSpec): unknown {
    return isSlotConflict(error)
        ? new ConflictException(
              `Import ${spec.label} lain sedang berjalan untuk versi ini — coba lagi`
          )
        : error;
}
