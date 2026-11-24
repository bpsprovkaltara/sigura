import { AppError } from "@/core/errors/app-error";
import type { AreaLevel } from "@/core/entities/area";
import { MASTER_COLUMNS } from "@/core/entities/thematic";
import type { ThematicRepository } from "@/core/repositories/thematic-repository";
import { toCategoryValue, toNumericValue } from "./choropleth-values";
import { quantileBreaks } from "./quantile-breaks";

export type MasterChoropleth =
  | { kind: "numeric"; column: string; values: Record<string, number>; breaks: number[] }
  | { kind: "categorical"; column: string; values: Record<string, string>; categories: string[] };

/**
 * Choropleth dari Area.attrs master (bukan ThematicRow): numerik pakai quantile,
 * kategorik pakai kelas diskrit terurut. Urutan cek sama dengan Nest — versi (404)
 * diperiksa sebelum ketersediaan kolom (400). Validasi `version`/`level`/`column`
 * wajib dilakukan di batas HTTP (parser), bukan di sini.
 */
export async function getMasterChoropleth(
  repository: Pick<ThematicRepository, "findVersion" | "listAreaAttrs">,
  input: { versionCode: string; level: AreaLevel; column: string; parentCode?: string },
): Promise<MasterChoropleth> {
  const version = await repository.findVersion(input.versionCode);
  if (!version) throw new AppError("NOT_FOUND", `Versi ${input.versionCode} tidak ditemukan`);

  const columnDef = (MASTER_COLUMNS[input.level] ?? []).find((column) => column.key === input.column);
  if (!columnDef) {
    throw new AppError("VALIDATION", `Kolom ${input.column} tidak tersedia untuk level ${input.level}`);
  }

  const areas = await repository.listAreaAttrs({
    versionId: version.id,
    level: input.level,
    ...(input.parentCode ? { parentCode: input.parentCode } : {}),
  });

  if (columnDef.kind === "numeric") {
    const values: Record<string, number> = {};
    for (const area of areas) {
      const n = toNumericValue((area.attrs as Record<string, unknown> | null)?.[input.column]);
      if (n !== null) values[area.code] = n;
    }
    return { kind: "numeric", column: input.column, ...quantileBreaks(values) };
  }

  const values: Record<string, string> = {};
  const categorySet = new Set<string>();
  for (const area of areas) {
    const category = toCategoryValue((area.attrs as Record<string, unknown> | null)?.[input.column]);
    if (category !== null) {
      values[area.code] = category;
      categorySet.add(category);
    }
  }
  return { kind: "categorical", column: input.column, values, categories: [...categorySet].sort() };
}
