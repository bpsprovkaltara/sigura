import { AppError } from "@/core/errors/app-error";
import type { JsonValue } from "@/core/entities/wilkerstat/types";
import type { ThematicRepository } from "@/core/repositories/thematic-repository";

export interface DatasetRow {
  areaCode: string;
  name: string;
  data: JsonValue;
}

/**
 * Baris dataset + nama wilayah (join Area pada versi/level dataset) untuk tab datatable.
 * `parentCode` mempersempit ke wilayah yang Area-nya ber-parent kode itu; kode tanpa Area
 * tetap dikembalikan dengan nama = kode.
 */
export async function getDatasetRows(
  repository: Pick<ThematicRepository, "findDataset" | "listRows" | "listAreaNames">,
  input: { datasetId: string; parentCode?: string },
): Promise<DatasetRow[]> {
  const dataset = await repository.findDataset(input.datasetId);
  if (!dataset) throw new AppError("NOT_FOUND", "Dataset tidak ditemukan");

  const rows = await repository.listRows(dataset.id);
  const areas = await repository.listAreaNames({
    versionId: dataset.versionId,
    level: dataset.level,
    codes: rows.map((row) => row.areaCode),
    ...(input.parentCode ? { parentCode: input.parentCode } : {}),
  });
  const nameByCode = new Map(areas.map((area) => [area.code, area.name]));
  const allowed = input.parentCode ? new Set(areas.map((area) => area.code)) : null;

  return rows
    .filter((row) => !allowed || allowed.has(row.areaCode))
    .map((row) => ({
      areaCode: row.areaCode,
      name: nameByCode.get(row.areaCode) ?? row.areaCode,
      data: row.data,
    }));
}
