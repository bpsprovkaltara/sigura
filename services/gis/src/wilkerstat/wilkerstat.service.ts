import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import { Prisma, VersionStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { LEVEL_CODE_LENGTH, PARENT_LEVELS, SIMPLIFY_TOLERANCE } from "./levels";

interface SlsFeature {
    type: "Feature";
    properties: Record<string, unknown>;
    geometry: { type: string; coordinates: unknown };
}

const BATCH_SIZE = 500;
const GEOM_BATCH_SIZE = 200;

@Injectable()
export class WilkerstatService {
    constructor(private readonly prisma: PrismaService) {}

    listVersions() {
        return this.prisma.wilkerstatVersion.findMany({
            orderBy: [{ year: "desc" }, { semester: "desc" }],
        });
    }

    /**
     * Import dump FRS-MFD (GeoJSON SLS-level) → versi DRAFT.
     * Idempotent: re-import versi DRAFT = wipe & replace.
     */
    async import(params: {
        code: string;
        dump: Buffer;
        bridge?: Buffer;
        sourceFile?: string;
    }) {
        const { code, dump, bridge, sourceFile } = params;

        const [yearStr, semesterStr] = code.split(".");
        const year = Number(yearStr);
        const semester = Number(semesterStr);
        if (!Number.isInteger(year) || ![1, 2].includes(semester)) {
            throw new BadRequestException(`Kode versi tidak valid: "${code}" (format: "2024.1")`);
        }

        // ponytail: JSON.parse buffer penuh — dump 11MB aman di memori;
        // ganti streaming parser (stream-json) bila source tumbuh >100MB.
        let fc: { type?: string; features?: SlsFeature[] };
        try {
            fc = JSON.parse(dump.toString("utf-8"));
        } catch {
            throw new BadRequestException("File dump bukan JSON valid");
        }
        if (fc.type !== "FeatureCollection" || !Array.isArray(fc.features) || fc.features.length === 0) {
            throw new BadRequestException("File dump bukan GeoJSON FeatureCollection berisi feature");
        }

        const features = fc.features.filter(
            (f) =>
                typeof f?.properties?.idsls === "string" &&
                (f.properties.idsls as string).length === 14 &&
                f.geometry?.coordinates != null // feature tanpa geometri merusak batch ST_GeomFromGeoJSON
        );
        if (features.length === 0) {
            throw new BadRequestException("Tidak ada feature dengan properti idsls 14 digit");
        }

        // Versi: buat DRAFT baru atau wipe DRAFT lama (idempotent)
        let version = await this.prisma.wilkerstatVersion.findUnique({ where: { code } });
        if (version && version.status !== VersionStatus.DRAFT) {
            throw new ConflictException(`Versi ${code} berstatus ${version.status}, tidak bisa di-reimport`);
        }
        if (version) {
            await this.prisma.area.deleteMany({ where: { versionId: version.id } });
            await this.prisma.areaCorrespondence.deleteMany({ where: { toVersionId: version.id } });
            version = await this.prisma.wilkerstatVersion.update({
                where: { id: version.id },
                data: { sourceFile: sourceFile ?? null, importedAt: null },
            });
        } else {
            version = await this.prisma.wilkerstatVersion.create({
                data: { code, year, semester, sourceFile: sourceFile ?? null },
            });
        }
        const versionId = version.id;

        // 1. Insert Area level SLS batch 500
        for (let i = 0; i < features.length; i += BATCH_SIZE) {
            const chunk = features.slice(i, i + BATCH_SIZE);
            await this.prisma.area.createMany({
                data: chunk.map((f) => {
                    const p = f.properties;
                    const idsls = p.idsls as string;
                    return {
                        versionId,
                        level: "SLS" as const,
                        code: idsls,
                        parentCode: idsls.slice(0, LEVEL_CODE_LENGTH.DESA),
                        name: String(p.nmsls ?? idsls),
                        attrs: {
                            luas: p.luas ?? null,
                            muatan: p.muatan ?? null,
                            kk: p.kk ?? null,
                            nmprov: p.nmprov ?? null,
                            nmkab: p.nmkab ?? null,
                            nmkec: p.nmkec ?? null,
                            nmdesa: p.nmdesa ?? null,
                        } as Prisma.InputJsonValue,
                    };
                }),
                skipDuplicates: true,
            });
        }

        // 2. Tulis geom SLS via raw SQL batch
        for (let i = 0; i < features.length; i += GEOM_BATCH_SIZE) {
            const chunk = features.slice(i, i + GEOM_BATCH_SIZE);
            const values = Prisma.join(
                chunk.map(
                    (f) =>
                        Prisma.sql`(${f.properties.idsls as string}::text, ${JSON.stringify(f.geometry)}::text)`
                )
            );
            await this.prisma.$executeRaw`
                UPDATE "Area" a
                SET geom = ST_Multi(ST_GeomFromGeoJSON(v.gj))
                FROM (VALUES ${values}) AS v(code, gj)
                WHERE a."versionId" = ${versionId} AND a.code = v.code`;
        }

        // 3. Buat row parent (nama dari properti dump), lalu dissolve geom dari SLS.
        //    Semua level parent di-dissolve LANGSUNG dari geom SLS (bukan berjenjang)
        //    — matematis identik karena idsls hierarkis, dan bebas bug urutan.
        for (const { level, codeLen, parentLen, nameProp } of PARENT_LEVELS) {
            const parents = new Map<string, string>();
            for (const f of features) {
                const pcode = (f.properties.idsls as string).slice(0, codeLen);
                if (!parents.has(pcode)) {
                    parents.set(pcode, String(f.properties[nameProp] ?? pcode));
                }
            }
            const rows = [...parents.entries()].map(([pcode, name]) => ({
                versionId,
                level,
                code: pcode,
                parentCode: parentLen ? pcode.slice(0, parentLen) : null,
                name,
            }));
            for (let i = 0; i < rows.length; i += BATCH_SIZE) {
                await this.prisma.area.createMany({
                    data: rows.slice(i, i + BATCH_SIZE),
                    skipDuplicates: true,
                });
            }

            await this.prisma.$executeRaw`
                UPDATE "Area" p
                SET geom = c.g
                FROM (
                    SELECT substring(code from 1 for ${codeLen}::int) AS pcode,
                           ST_Multi(ST_Union(geom)) AS g
                    FROM "Area"
                    WHERE "versionId" = ${versionId} AND level = 'SLS'::"AreaLevel" AND geom IS NOT NULL
                    GROUP BY 1
                ) c
                WHERE p."versionId" = ${versionId}
                  AND p.level = ${level}::"AreaLevel"
                  AND p.code = c.pcode`;
        }

        // 4. geom_simplified per level
        for (const [level, tolerance] of Object.entries(SIMPLIFY_TOLERANCE)) {
            await this.prisma.$executeRaw`
                UPDATE "Area"
                SET geom_simplified = ST_Multi(ST_SimplifyPreserveTopology(geom, ${tolerance}))
                WHERE "versionId" = ${versionId}
                  AND level = ${level}::"AreaLevel"
                  AND geom IS NOT NULL`;
        }

        // 5. Bridge file (opsional): CSV fromCode,toCode,type — dari versi ACTIVE saat ini ke versi baru
        let bridgeRows = 0;
        if (bridge) {
            bridgeRows = await this.importBridge(bridge, versionId);
        }

        const counts = await this.prisma.area.groupBy({
            by: ["level"],
            where: { versionId },
            _count: true,
        });

        return {
            versionId,
            code,
            status: "DRAFT",
            areaCounts: Object.fromEntries(counts.map((c) => [c.level, c._count])),
            bridgeRows,
        };
    }

    private async importBridge(bridge: Buffer, toVersionId: string): Promise<number> {
        const active = await this.prisma.wilkerstatVersion.findFirst({
            where: { status: VersionStatus.ACTIVE },
        });
        if (!active) {
            throw new BadRequestException(
                "File bridge diunggah tapi belum ada versi ACTIVE sebagai asal korespondensi"
            );
        }

        const validTypes = new Set(["SPLIT", "MERGE", "RENAME", "UNCHANGED", "NEW", "DELETED"]);
        const lines = bridge.toString("utf-8").split(/\r?\n/).filter((l) => l.trim());
        const rows: { fromVersionId: string; toVersionId: string; fromCode: string; toCode: string; type: "SPLIT" | "MERGE" | "RENAME" | "UNCHANGED" | "NEW" | "DELETED" }[] = [];

        for (const line of lines) {
            const [fromCode, toCode, type] = line.split(/[,;]/).map((s) => s.trim());
            if (!validTypes.has(type)) continue; // skip header / baris tak valid
            rows.push({
                fromVersionId: active.id,
                toVersionId,
                fromCode,
                toCode,
                type: type as (typeof rows)[number]["type"],
            });
        }

        for (let i = 0; i < rows.length; i += BATCH_SIZE) {
            await this.prisma.areaCorrespondence.createMany({ data: rows.slice(i, i + BATCH_SIZE) });
        }
        return rows.length;
    }

    /** Aktifkan versi DRAFT; versi ACTIVE sebelumnya di-archive. */
    async activate(id: string) {
        const version = await this.prisma.wilkerstatVersion.findUnique({ where: { id } });
        if (!version) throw new NotFoundException("Versi tidak ditemukan");
        if (version.status === VersionStatus.ACTIVE) return version;

        const [, activated] = await this.prisma.$transaction([
            this.prisma.wilkerstatVersion.updateMany({
                where: { status: VersionStatus.ACTIVE },
                data: { status: VersionStatus.ARCHIVED },
            }),
            this.prisma.wilkerstatVersion.update({
                where: { id },
                data: { status: VersionStatus.ACTIVE, importedAt: new Date() },
            }),
        ]);
        return activated;
    }
}
