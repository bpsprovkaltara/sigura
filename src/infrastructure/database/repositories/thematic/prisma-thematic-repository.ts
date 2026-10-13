import { type AreaLevel as PrismaAreaLevel, type PrismaClient } from "@prisma/client";
import type { AreaLevel } from "@/core/entities/area";
import type { JsonValue } from "@/core/entities/wilkerstat/types";
import type { ThematicDatasetRecord, ThematicRepository } from "@/core/repositories/thematic-repository";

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
}
