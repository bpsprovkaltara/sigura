import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CorrespondenceType, Prisma, VersionStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { LEVEL_CODE_LENGTH, PROVINCE_CODE } from "./levels";
import { hierarchyPreviousColumn } from "./wilkerstat-datasets";
import { tryAcquireWilkerstatLock, WILKERSTAT_TRANSACTION_OPTIONS } from "./wilkerstat-lock";
import { assertProvinceGeometry, finalizeProvince } from "./wilkerstat-province";
import { WilkerstatReadinessService } from "./wilkerstat-readiness.service";
import { WilkerstatStagingRepository } from "./wilkerstat-staging.repository";
import { ProjectedWilkerstatArea, WilkerstatReleaseResult } from "./wilkerstat.types";
import { parseVersionCode, previousVersionCode } from "./wilkerstat-version-code";

const CORRESPONDENCE_BATCH_SIZE = 500;

/** Label perubahan pada file hirarki BPS → tipe korespondensi. */
const CORRESPONDENCE_BY_LABEL: Record<string, CorrespondenceType> = {
    PECAH: CorrespondenceType.SPLIT,
    GABUNG: CorrespondenceType.MERGE,
    UBAH_TINGKATAN: CorrespondenceType.RENAME,
    UBAH_NAMA: CorrespondenceType.RENAME,
    BARU: CorrespondenceType.NEW,
    HAPUS: CorrespondenceType.DELETED,
};

interface RegistryRow {
    code: string;
    name: string;
    data: Prisma.JsonValue;
}

@Injectable()
export class WilkerstatReleaseService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly staging: WilkerstatStagingRepository,
        private readonly readiness: WilkerstatReadinessService
    ) {}

    async release(rawVersionCode: string): Promise<WilkerstatReleaseResult> {
        const report = await this.readiness.assertReleasable(rawVersionCode);
        const version = report.version;

        return this.prisma.$transaction(async (tx) => {
            if (!(await tryAcquireWilkerstatLock(tx))) {
                throw new ConflictException("Rilis atau import Wilkerstat lain sedang berjalan");
            }

            const [subSls, desa] = await Promise.all([
                currentRows(tx, version.id, "MSUBSLS"),
                currentRows(tx, version.id, "MFD"),
            ]);
            const areas = projectAreas(subSls, desa);

            const areaCounts = await this.staging.materialize(tx, version.id, areas);
            await finalizeProvince(tx, version.id);
            await assertProvinceGeometry(tx, version.id);

            const archived = await tx.wilkerstatVersion.findFirst({
                where: { status: VersionStatus.ACTIVE },
            });
            const correspondences = archived
                ? await this.writeCorrespondence(tx, version.id, version.code, archived.id)
                : 0;

            if (archived) {
                await tx.wilkerstatVersion.update({
                    where: { id: archived.id },
                    data: { status: VersionStatus.ARCHIVED },
                });
            }
            await tx.wilkerstatVersion.update({
                where: { id: version.id },
                data: { status: VersionStatus.ACTIVE, importedAt: new Date() },
            });

            return {
                versionCode: version.code,
                status: "ACTIVE" as const,
                areaCounts,
                correspondences,
                archivedVersionCode: archived?.code ?? null,
            };
        }, WILKERSTAT_TRANSACTION_OPTIONS);
    }

    /**
     * Mengaktifkan kembali versi ARCHIVED. Snapshot `Area` tiap versi bersifat
     * immutable dan tidak pernah dihapus, jadi rollback hanya memindahkan
     * status — tidak ada yang perlu dibangun ulang.
     */
    async rollback(rawVersionCode: string) {
        const code = parseVersionCode(rawVersionCode).code;

        return this.prisma.$transaction(async (tx) => {
            if (!(await tryAcquireWilkerstatLock(tx))) {
                throw new ConflictException("Rilis atau import Wilkerstat lain sedang berjalan");
            }

            const target = await tx.wilkerstatVersion.findUnique({ where: { code } });
            if (!target) {
                throw new NotFoundException(`Versi ${code} tidak ditemukan`);
            }
            if (target.status === VersionStatus.ACTIVE) {
                return target;
            }
            if (target.status !== VersionStatus.ARCHIVED) {
                throw new ConflictException(
                    `Versi ${code} berstatus ${target.status}, hanya versi ARCHIVED yang bisa diaktifkan kembali`
                );
            }

            await assertSnapshotUsable(tx, target.id, code, target.legacy);
            await tx.wilkerstatVersion.updateMany({
                where: { status: VersionStatus.ACTIVE },
                data: { status: VersionStatus.ARCHIVED },
            });
            return tx.wilkerstatVersion.update({
                where: { id: target.id },
                data: { status: VersionStatus.ACTIVE },
            });
        }, WILKERSTAT_TRANSACTION_OPTIONS);
    }

    /**
     * File hirarki memetakan kode versi lalu ke kode versi ini. Hanya baris
     * yang benar-benar berubah yang disimpan — "tidak berubah" sudah tersirat
     * dari kode yang sama muncul di kedua snapshot, dan menyimpan 3.459 baris
     * UNCHANGED hanya menambah berat tanpa menambah informasi.
     */
    private async writeCorrespondence(
        tx: Prisma.TransactionClient,
        versionId: string,
        versionCode: string,
        fromVersionId: string
    ): Promise<number> {
        const rows = await currentRows(tx, versionId, "HIRARKI_SLS");
        if (rows.length === 0) {
            return 0;
        }

        const previousColumn = hierarchyPreviousColumn(
            previousVersionCode(parseVersionCode(versionCode))
        );
        const entries = rows.flatMap((row) => {
            const data = (row.data ?? {}) as Record<string, unknown>;
            const fromCode = String(data[previousColumn] ?? "").trim();
            const label = String(data.ket_perub ?? "").trim().toUpperCase();
            const type = CORRESPONDENCE_BY_LABEL[label];
            if (!fromCode) {
                return [{ fromVersionId, toVersionId: versionId, fromCode: "", toCode: row.code, type: CorrespondenceType.NEW }];
            }
            if (!type && fromCode === row.code) {
                return [];
            }
            return [
                {
                    fromVersionId,
                    toVersionId: versionId,
                    fromCode,
                    toCode: row.code,
                    type: type ?? CorrespondenceType.RENAME,
                },
            ];
        });

        await tx.areaCorrespondence.deleteMany({ where: { toVersionId: versionId } });
        for (let offset = 0; offset < entries.length; offset += CORRESPONDENCE_BATCH_SIZE) {
            await tx.areaCorrespondence.createMany({
                data: entries.slice(offset, offset + CORRESPONDENCE_BATCH_SIZE),
            });
        }
        return entries.length;
    }
}

function currentRows(
    tx: Prisma.TransactionClient,
    versionId: string,
    dataset: "MSUBSLS" | "MFD" | "HIRARKI_SLS"
): Promise<RegistryRow[]> {
    return tx.wilkerstatMasterRow.findMany({
        where: { batch: { versionId, dataset, supersededAt: null } },
        select: { code: true, name: true, data: true },
        orderBy: { code: "asc" },
    });
}

/**
 * Membangun hierarki PROVINSI→SUB_SLS dari msubsls saja: file itu sudah
 * memuat seluruh kolom hierarki inline. MFD hanya menyumbang atribut desa.
 */
export function projectAreas(
    subSls: RegistryRow[],
    desa: RegistryRow[]
): ProjectedWilkerstatArea[] {
    const desaAttrs = new Map(desa.map((row) => [row.code, row.data]));
    const areas = new Map<string, ProjectedWilkerstatArea>();
    const put = (area: ProjectedWilkerstatArea) => {
        if (!areas.has(`${area.level}:${area.code}`)) {
            areas.set(`${area.level}:${area.code}`, area);
        }
    };

    for (const row of subSls) {
        const data = (row.data ?? {}) as Record<string, unknown>;
        const code = row.code;
        const kabCode = code.slice(0, LEVEL_CODE_LENGTH.KABUPATEN);
        const kecCode = code.slice(0, LEVEL_CODE_LENGTH.KECAMATAN);
        const desaCode = code.slice(0, LEVEL_CODE_LENGTH.DESA);
        const slsCode = code.slice(0, LEVEL_CODE_LENGTH.SLS);
        const subSlsSuffix = code.slice(LEVEL_CODE_LENGTH.SLS);

        put({
            level: "PROVINSI",
            code: PROVINCE_CODE,
            parentCode: null,
            name: text(data.nmprov, "KALIMANTAN UTARA"),
        });
        put({
            level: "KABUPATEN",
            code: kabCode,
            parentCode: PROVINCE_CODE,
            name: text(data.nmkab, kabCode),
        });
        put({ level: "KECAMATAN", code: kecCode, parentCode: kabCode, name: text(data.nmkec, kecCode) });
        put({
            level: "DESA",
            code: desaCode,
            parentCode: kecCode,
            name: text(data.nmdesa, desaCode),
            attrs: (desaAttrs.get(desaCode) ?? undefined) as Prisma.InputJsonValue | undefined,
        });
        put({ level: "SLS", code: slsCode, parentCode: desaCode, name: row.name });
        put({
            level: "SUB_SLS",
            code,
            parentCode: slsCode,
            // kdsubsls "00" berarti SLS tidak terbagi — namanya tetap nama SLS.
            name: subSlsSuffix === "00" ? row.name : `${row.name} (Sub ${subSlsSuffix})`,
            attrs: data as Prisma.InputJsonValue,
        });
    }

    return [...areas.values()];
}

function text(value: unknown, fallback: string): string {
    const result = String(value ?? "").trim();
    return result === "" ? fallback : result;
}

async function assertSnapshotUsable(
    tx: Prisma.TransactionClient,
    versionId: string,
    code: string,
    legacy: boolean
): Promise<void> {
    const [row] = await tx.$queryRaw<Array<{ subsls: bigint; provinsi: bigint; broken: bigint }>>`
        SELECT
          count(*) FILTER (WHERE level = 'SUB_SLS'::"AreaLevel") AS subsls,
          count(*) FILTER (WHERE level = 'PROVINSI'::"AreaLevel") AS provinsi,
          count(*) FILTER (
            WHERE geom IS NULL OR ST_IsEmpty(geom) OR NOT ST_IsValid(geom)
          ) AS broken
        FROM "Area"
        WHERE "versionId" = ${versionId}`;

    if (Number(row?.provinsi ?? 0) !== 1) {
        throw new ConflictException(`Snapshot versi ${code} tidak punya area provinsi`);
    }
    if (Number(row?.broken ?? 0) > 0) {
        throw new ConflictException(`Snapshot versi ${code} memuat geometri rusak`);
    }
    // Snapshot legacy (2024.1) dibangun sebelum registry ada dan berhenti di
    // level SLS — tidak boleh dituntut punya SUB_SLS.
    if (!legacy && Number(row?.subsls ?? 0) === 0) {
        throw new ConflictException(`Snapshot versi ${code} tidak memuat SUB_SLS`);
    }
}
