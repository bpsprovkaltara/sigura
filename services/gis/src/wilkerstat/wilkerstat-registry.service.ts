import { BadRequestException, ConflictException, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { AppError } from "@/core/errors/app-error";
import type { JsonObject } from "@/core/entities/wilkerstat/types";
import type { MasterRow } from "@/core/repositories/wilkerstat-repository";
import { PrismaWilkerstatRepository } from "@/infrastructure/database/repositories/spatial/prisma-wilkerstat-repository";
import {
    downloadSourceFile,
    importMaster,
    listMasterBatches,
    listMasterRows,
} from "@/core/use-cases/wilkerstat/master-registry";
import { PrismaService } from "../prisma/prisma.service";
import { MasterDatasetSpec, resolveMasterDataset } from "./wilkerstat-datasets";
import { WilkerstatMasterParser } from "./wilkerstat-master.parser";
import { parseVersionCode } from "./wilkerstat-version-code";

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

    private repository() {
        return new PrismaWilkerstatRepository(this.prisma);
    }

    async importMaster(rawVersionCode: string, rawDataset: string, file: UploadedFile | undefined, userId: string) {
        if (!file?.buffer?.length) throw new BadRequestException("File master wajib diunggah");
        const spec = resolveMasterDataset(rawDataset);
        const parsed = this.parser.parse(file.buffer, spec, parseVersionCode(rawVersionCode));
        try {
            return await importMaster(this.repository(), {
                versionCode: rawVersionCode,
                dataset: rawDataset,
                importedById: userId,
                rows: parsed.rows as unknown as MasterRow[],
                rowCount: parsed.rowCount,
                codeSetHash: parsed.codeSetHash,
                stats: parsed.stats as unknown as JsonObject,
                sourceFile: {
                    originalName: file.originalname,
                    mimeType: file.mimetype ?? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    byteSize: file.buffer.length,
                    sha256: createHash("sha256").update(file.buffer).digest("hex"),
                    bytes: new Uint8Array(file.buffer),
                },
            });
        } catch (error) {
            throw mapSlotConflict(error, spec);
        }
    }

    listRows(rawVersionCode: string, rawDataset: string, query: MasterRowQuery) {
        return listMasterRows(this.repository(), rawVersionCode, rawDataset, query);
    }

    async listBatches(rawVersionCode: string, rawDataset: string) {
        try {
            const batches = await listMasterBatches(this.repository(), rawVersionCode, rawDataset);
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

    async downloadFile(batchId: string, fileId: string) {
        const file = await downloadSourceFile(this.repository(), batchId, fileId);
        return {
            bytes: Buffer.from(file.bytes ?? new Uint8Array()),
            mimeType: file.mimeType,
            fileName: file.fileName,
        };
    }
}

export function isSlotConflict(error: unknown): boolean {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") return false;
    const target = String(error.meta?.target ?? "");
    return target.includes("scopeCode") && target.includes("dataset");
}

function mapSlotConflict(error: unknown, spec: MasterDatasetSpec): unknown {
    return isSlotConflict(error)
        ? new ConflictException(`Import ${spec.label} lain sedang berjalan untuk versi ini — coba lagi`)
        : error;
}
