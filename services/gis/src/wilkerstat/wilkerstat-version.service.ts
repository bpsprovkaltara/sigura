import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { VersionStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { parseVersionCode } from "./wilkerstat-version-code";

@Injectable()
export class WilkerstatVersionService {
    constructor(private readonly prisma: PrismaService) {}

    listVersions() {
        return this.prisma.wilkerstatVersion.findMany({
            orderBy: [{ year: "desc" }, { semester: "desc" }],
        });
    }

    /**
     * Versi harus dibuat lebih dulu; seluruh import menempel padanya. Hanya
     * satu DRAFT boleh hidup — dua draft berarti dua kandidat rilis dan tidak
     * ada cara menentukan mana yang dimaksud saat mengimpor master.
     */
    async createVersion(rawCode: string) {
        const version = parseVersionCode(rawCode);

        const existing = await this.prisma.wilkerstatVersion.findUnique({
            where: { code: version.code },
        });
        if (existing) {
            throw new ConflictException(
                `Versi ${version.code} sudah ada dengan status ${existing.status}`
            );
        }

        const openDraft = await this.prisma.wilkerstatVersion.findFirst({
            where: { status: VersionStatus.DRAFT },
        });
        if (openDraft) {
            throw new ConflictException(
                `Versi ${openDraft.code} masih DRAFT — rilis atau batalkan dulu sebelum membuat versi baru`
            );
        }

        return this.prisma.wilkerstatVersion.create({
            data: { code: version.code, year: version.year, semester: version.semester },
        });
    }

    /**
     * Membatalkan DRAFT. Batch dan barisnya ikut terhapus lewat cascade;
     * statusnya disimpan sebagai CANCELLED, bukan dihapus, supaya kode versi
     * yang pernah dipakai tidak dipakai ulang diam-diam.
     */
    async cancelVersion(rawCode: string) {
        const version = parseVersionCode(rawCode);
        const record = await this.prisma.wilkerstatVersion.findUnique({
            where: { code: version.code },
        });
        if (!record) {
            throw new NotFoundException(`Versi ${version.code} tidak ditemukan`);
        }
        if (record.status !== VersionStatus.DRAFT) {
            throw new ConflictException(
                `Versi ${version.code} berstatus ${record.status}, hanya DRAFT yang bisa dibatalkan`
            );
        }

        return this.prisma.$transaction(async (tx) => {
            await tx.wilkerstatImportBatch.deleteMany({ where: { versionId: record.id } });
            await tx.wilkerstatAreaStage.deleteMany({ where: { versionId: record.id } });
            await tx.area.deleteMany({ where: { versionId: record.id } });
            return tx.wilkerstatVersion.update({
                where: { id: record.id },
                data: { status: VersionStatus.CANCELLED },
            });
        });
    }
}
