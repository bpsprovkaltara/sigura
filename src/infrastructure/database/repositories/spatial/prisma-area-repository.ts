import { Prisma, type AreaLevel as PrismaAreaLevel, type PrismaClient } from "@prisma/client";
import type { AreaFeatureCollection, AreaLevel, AreaPageQuery, AreaRow } from "@/core/entities/area";
import type { AreaRepository } from "@/core/repositories/area-repository";

const areaSelect = {
  code: true,
  name: true,
  level: true,
  parentCode: true,
  attrs: true,
} satisfies Prisma.AreaSelect;

function toAreaLevel(level: AreaLevel): PrismaAreaLevel {
  return level as PrismaAreaLevel;
}

export class PrismaAreaRepository implements AreaRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findVersion(code: string): Promise<{ id: string; status: string } | null> {
    return this.prisma.wilkerstatVersion.findUnique({
      where: { code },
      select: { id: true, status: true },
    });
  }

  findActiveVersion(): Promise<{ id: string; code: string } | null> {
    return this.prisma.wilkerstatVersion.findFirst({
      where: { status: "ACTIVE" },
      select: { id: true, code: true },
    });
  }

  listOperational(versionId: string) {
    return this.prisma.area.findMany({
      where: { versionId },
      select: { code: true, name: true, level: true, parentCode: true },
      orderBy: { code: "asc" },
    });
  }

  levelsByCode(versionCode: string, codes: string[]): Promise<{ code: string; level: AreaLevel }[]> {
    return this.prisma.area.findMany({
      where: { version: { code: versionCode }, code: { in: codes } },
      select: { code: true, level: true },
    });
  }

  list(input: { versionId: string; level: AreaLevel; parentCode?: string }): Promise<AreaRow[]> {
    return this.prisma.area.findMany({
      where: {
        versionId: input.versionId,
        level: toAreaLevel(input.level),
        ...(input.parentCode ? { parentCode: input.parentCode } : {}),
      },
      select: areaSelect,
      orderBy: { code: "asc" },
    });
  }

  async listPage(input: AreaPageQuery & { versionId: string }): Promise<{ rows: AreaRow[]; total: number }> {
    const where: Prisma.AreaWhereInput = {
      versionId: input.versionId,
      ...(input.level ? { level: toAreaLevel(input.level) } : {}),
      ...(input.parentCode ? { parentCode: input.parentCode } : {}),
      ...(input.q ? { name: { contains: input.q, mode: "insensitive" } } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.area.findMany({
        where,
        select: areaSelect,
        orderBy: { code: "asc" },
        skip: (input.page - 1) * input.pageSize,
        take: input.pageSize,
      }),
      this.prisma.area.count({ where }),
    ]);
    return { rows, total };
  }

  async geojson(input: { versionId: string; level: AreaLevel; parentCode?: string }): Promise<AreaFeatureCollection> {
    const parentFilter = input.parentCode
      ? Prisma.sql`AND "parentCode" = ${input.parentCode}`
      : Prisma.empty;
    const result = await this.prisma.$queryRaw<{ fc: AreaFeatureCollection | null }[]>`
      SELECT jsonb_build_object(
        'type', 'FeatureCollection',
        'features', COALESCE(jsonb_agg(jsonb_build_object(
          'type', 'Feature',
          'geometry', ST_AsGeoJSON(geom_simplified)::jsonb,
          'properties', jsonb_build_object('code', code, 'name', name, 'level', level)
        )), '[]'::jsonb)
      ) AS fc
      FROM "Area"
      WHERE "versionId" = ${input.versionId}
        AND level = ${toAreaLevel(input.level)}::"AreaLevel"
        AND geom_simplified IS NOT NULL
        ${parentFilter}`;
    return result[0]?.fc ?? { type: "FeatureCollection", features: [] };
  }
}
