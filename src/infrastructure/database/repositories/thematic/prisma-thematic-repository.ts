import { type AreaLevel as PrismaAreaLevel, type PrismaClient } from "@prisma/client";
import type { AreaLevel } from "@/core/entities/area";
import type { JsonValue } from "@/core/entities/wilkerstat/types";
import type {
  ThematicAreaAttrs,
  ThematicAreaName,
  ThematicDatasetRecord,
  ThematicRepository,
  ThematicRowRecord,
} from "@/core/repositories/thematic-repository";

function toPrismaLevel(level: AreaLevel): PrismaAreaLevel {
  return level as PrismaAreaLevel;
}

export class PrismaThematicRepository implements ThematicRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listDatasets(filters: { versionCode?: string; level?: AreaLevel }): Promise<ThematicDatasetRecord[]> {
    const rows = await this.prisma.thematicDataset.findMany({
      where: {
        ...(filters.versionCode ? { version: { code: filters.versionCode } } : {}),
        ...(filters.level ? { level: toPrismaLevel(filters.level) } : {}),
      },
      include: {
        version: { select: { code: true, status: true } },
        _count: { select: { rows: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      source: row.source,
      versionId: row.versionId,
      level: row.level,
      columns: row.columns as JsonValue,
      createdById: row.createdById,
      createdAt: row.createdAt,
      version: { code: row.version.code, status: row.version.status },
      _count: { rows: row._count.rows },
    }));
  }

  async findDataset(id: string) {
    const dataset = await this.prisma.thematicDataset.findUnique({
      where: { id },
      select: { id: true, versionId: true, level: true },
    });
    return dataset ? { ...dataset, level: dataset.level as AreaLevel } : null;
  }

  async listRows(datasetId: string): Promise<ThematicRowRecord[]> {
    const rows = await this.prisma.thematicRow.findMany({
      where: { datasetId },
      select: { areaCode: true, data: true },
    });
    return rows.map((row) => ({ areaCode: row.areaCode, data: row.data as JsonValue }));
  }

  findVersion(code: string) {
    return this.prisma.wilkerstatVersion.findUnique({ where: { code }, select: { id: true } });
  }

  listAreaNames(input: { versionId: string; level: AreaLevel; codes: string[]; parentCode?: string }) {
    return this.prisma.area.findMany({
      where: {
        versionId: input.versionId,
        level: toPrismaLevel(input.level),
        code: { in: input.codes },
        ...(input.parentCode ? { parentCode: input.parentCode } : {}),
      },
      select: { code: true, name: true },
    });
  }

  async listAreaAttrs(input: { versionId: string; level: AreaLevel; parentCode?: string }): Promise<ThematicAreaAttrs[]> {
    const areas = await this.prisma.area.findMany({
      where: {
        versionId: input.versionId,
        level: toPrismaLevel(input.level),
        ...(input.parentCode ? { parentCode: input.parentCode } : {}),
      },
      select: { code: true, attrs: true },
    });
    return areas.map((area) => ({ code: area.code, attrs: area.attrs as JsonValue | null }));
  }

  listTemplateAreas(input: { versionId: string; level: AreaLevel; parentCode?: string }): Promise<ThematicAreaName[]> {
    return this.prisma.area.findMany({
      where: {
        versionId: input.versionId,
        level: toPrismaLevel(input.level),
        ...(input.parentCode ? { parentCode: input.parentCode } : {}),
      },
      select: { code: true, name: true },
      orderBy: { code: "asc" },
    });
  }
}
