import { type AreaLevel as PrismaAreaLevel, type Prisma, type PrismaClient } from "@prisma/client";
import type { AreaLevel } from "@/core/entities/area";
import type { JsonValue } from "@/core/entities/wilkerstat/types";
import type {
  ThematicAreaAttrs,
  ThematicAreaName,
  ThematicDatasetMutationRecord,
  ThematicDatasetRecord,
  ThematicRepository,
  ThematicRowRecord,
  ThematicRowWrite,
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

  async listAreaCodes(input: { versionId: string; level?: AreaLevel }): Promise<string[]> {
    const areas = await this.prisma.area.findMany({
      where: {
        versionId: input.versionId,
        ...(input.level ? { level: toPrismaLevel(input.level) } : {}),
      },
      select: { code: true },
    });
    return areas.map((area) => area.code);
  }

  async findDatasetMutation(id: string): Promise<ThematicDatasetMutationRecord | null> {
    const dataset = await this.prisma.thematicDataset.findUnique({ where: { id } });
    return dataset ? toMutationRecord(dataset) : null;
  }

  async listRowData(datasetId: string, areaCodes: string[]): Promise<ThematicRowRecord[]> {
    const rows = await this.prisma.thematicRow.findMany({
      where: { datasetId, areaCode: { in: areaCodes } },
      select: { areaCode: true, data: true },
    });
    return rows.map((row) => ({ areaCode: row.areaCode, data: row.data as JsonValue }));
  }

  createDatasetWithRows(input: Parameters<ThematicRepository["createDatasetWithRows"]>[0]) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.thematicDataset.create({
        data: {
          name: input.name,
          description: input.description,
          source: input.source,
          versionId: input.versionId,
          level: toPrismaLevel(input.level),
          columns: input.columns as unknown as Prisma.InputJsonValue,
          createdById: input.createdById,
        },
      });
      await tx.thematicRow.createMany({
        data: input.rows.map((row) => ({
          datasetId: created.id,
          areaCode: row.areaCode,
          data: row.data as Prisma.InputJsonValue,
        })),
      });
      return { id: created.id };
    });
  }

  async replaceRows(input: { datasetId: string; rows: ThematicRowWrite[] }) {
    await this.prisma.$transaction(async (tx) => {
      await tx.thematicRow.deleteMany({
        where: { datasetId: input.datasetId, areaCode: { in: input.rows.map((row) => row.areaCode) } },
      });
      await tx.thematicRow.createMany({
        data: input.rows.map((row) => ({
          datasetId: input.datasetId,
          areaCode: row.areaCode,
          data: row.data as Prisma.InputJsonValue,
        })),
      });
    });
  }

  async updateDataset(
    id: string,
    data: Parameters<ThematicRepository["updateDataset"]>[1],
  ): Promise<ThematicDatasetMutationRecord> {
    const dataset = await this.prisma.thematicDataset.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        source: data.source,
        columns: data.columns as unknown as Prisma.InputJsonValue,
      },
    });
    return toMutationRecord(dataset);
  }

  async deleteDataset(id: string) {
    await this.prisma.thematicDataset.delete({ where: { id } });
  }
}

function toMutationRecord(dataset: {
  id: string;
  name: string;
  description: string | null;
  source: string | null;
  versionId: string;
  level: PrismaAreaLevel;
  columns: Prisma.JsonValue;
  createdById: string;
  createdAt: Date;
}): ThematicDatasetMutationRecord {
  return {
    id: dataset.id,
    name: dataset.name,
    description: dataset.description,
    source: dataset.source,
    versionId: dataset.versionId,
    level: dataset.level as AreaLevel,
    columns: dataset.columns as JsonValue,
    createdById: dataset.createdById,
    createdAt: dataset.createdAt,
  };
}
