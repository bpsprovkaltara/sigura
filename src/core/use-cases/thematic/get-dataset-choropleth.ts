import { AppError } from "@/core/errors/app-error";
import type { ThematicRepository } from "@/core/repositories/thematic-repository";
import { toNumericValue } from "./choropleth-values";
import { quantileBreaks } from "./quantile-breaks";

export interface DatasetChoropleth {
  values: Record<string, number>;
  breaks: number[];
  column: string;
}

/**
 * Nilai per areaCode + quantile breaks 5 kelas untuk kolom terpilih.
 * Urutan cek sama dengan Nest: `column` kosong → 400 sebelum dataset dicari (404).
 */
export async function getDatasetChoropleth(
  repository: Pick<ThematicRepository, "findDataset" | "listRows">,
  input: { datasetId: string; column: string },
): Promise<DatasetChoropleth> {
  if (!input.column) throw new AppError("VALIDATION", "Query param 'column' wajib diisi");
  const dataset = await repository.findDataset(input.datasetId);
  if (!dataset) throw new AppError("NOT_FOUND", "Dataset tidak ditemukan");

  const rows = await repository.listRows(dataset.id);
  const values: Record<string, number> = {};
  for (const row of rows) {
    const n = toNumericValue((row.data as Record<string, unknown>)[input.column]);
    if (n !== null) values[row.areaCode] = n;
  }

  return { ...quantileBreaks(values), column: input.column };
}
