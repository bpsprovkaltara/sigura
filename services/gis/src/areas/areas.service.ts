import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { AreaLevel, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

const LEVELS = new Set(Object.values(AreaLevel));

@Injectable()
export class AreasService {
    constructor(private readonly prisma: PrismaService) {}

    private async resolveVersion(versionCode: string) {
        if (!versionCode) throw new BadRequestException("Query param 'version' wajib diisi");
        const version = await this.prisma.wilkerstatVersion.findUnique({
            where: { code: versionCode },
        });
        if (!version) throw new NotFoundException(`Versi ${versionCode} tidak ditemukan`);
        return version;
    }

    private assertLevel(level: string): AreaLevel {
        if (!LEVELS.has(level as AreaLevel)) {
            throw new BadRequestException(`Level tidak valid: ${level}`);
        }
        return level as AreaLevel;
    }

    /** List tanpa geom — untuk dropdown/breadcrumb. */
    async list(versionCode: string, level: string, parent?: string) {
        const version = await this.resolveVersion(versionCode);
        return this.prisma.area.findMany({
            where: {
                versionId: version.id,
                level: this.assertLevel(level),
                ...(parent ? { parentCode: parent } : {}),
            },
            select: { code: true, name: true, level: true, parentCode: true, attrs: true },
            orderBy: { code: "asc" },
        });
    }

    /** Filter+paginate tanpa geom — untuk datatable master (/wilkerstat/master). Fetch bertahap,
     *  bukan load-all: caller kirim page/pageSize sesuai scroll/klik halaman. */
    async listPaginated(params: {
        version: string;
        level?: string;
        parent?: string;
        q?: string;
        page: number;
        pageSize: number;
    }) {
        const version = await this.resolveVersion(params.version);
        const pageSize = Math.min(Math.max(params.pageSize, 1), 200);
        const page = Math.max(params.page, 1);
        const where: Prisma.AreaWhereInput = {
            versionId: version.id,
            ...(params.level ? { level: this.assertLevel(params.level) } : {}),
            ...(params.parent ? { parentCode: params.parent } : {}),
            ...(params.q ? { name: { contains: params.q, mode: "insensitive" } } : {}),
        };
        const [rows, total] = await this.prisma.$transaction([
            this.prisma.area.findMany({
                where,
                select: { code: true, name: true, level: true, parentCode: true, attrs: true },
                orderBy: { code: "asc" },
                skip: (page - 1) * pageSize,
                take: pageSize,
            }),
            this.prisma.area.count({ where }),
        ]);
        return { rows, total };
    }

    /** FeatureCollection dari geom_simplified, dibangun di SQL. */
    async geojson(versionCode: string, level: string, parent?: string) {
        const version = await this.resolveVersion(versionCode);
        const areaLevel = this.assertLevel(level);
        // DRAFT bisa berubah (wipe & reimport) — hanya versi final yang immutable
        const cacheable = version.status !== "DRAFT";

        const parentFilter = parent
            ? Prisma.sql`AND "parentCode" = ${parent}`
            : Prisma.empty;

        const result = await this.prisma.$queryRaw<{ fc: unknown }[]>`
            SELECT jsonb_build_object(
                'type', 'FeatureCollection',
                'features', COALESCE(jsonb_agg(
                    jsonb_build_object(
                        'type', 'Feature',
                        'geometry', ST_AsGeoJSON(geom_simplified)::jsonb,
                        'properties', jsonb_build_object('code', code, 'name', name, 'level', level)
                    )
                ), '[]'::jsonb)
            ) AS fc
            FROM "Area"
            WHERE "versionId" = ${version.id}
              AND level = ${areaLevel}::"AreaLevel"
              AND geom_simplified IS NOT NULL
              ${parentFilter}`;

        return {
            fc: result[0]?.fc ?? { type: "FeatureCollection", features: [] },
            cacheable,
        };
    }
}
