import { AppError } from "@/core/errors/app-error";
import type { AreaLevel } from "@/core/entities/area";
import type { ThematicTemplateRow } from "@/core/entities/thematic";
import type { ThematicRepository } from "@/core/repositories/thematic-repository";

/** Batas baris template; cakupan lebih besar harus dipersempit dengan `parent`. */
export const TEMPLATE_MAX_ROWS = 20_000;

/**
 * Baris sheet template unduhan (xlsx) — kode dijamin cocok dengan master karena
 * berasal dari Area versi/level terpilih, urut kode naik. Serialisasi xlsx dilakukan
 * di luar core (infrastructure) lewat composition.
 */
export async function buildThematicTemplate(
  repository: Pick<ThematicRepository, "findVersion" | "listTemplateAreas">,
  input: { versionCode: string; level: AreaLevel; parentCode?: string },
): Promise<{ filename: string; rows: ThematicTemplateRow[] }> {
  const version = await repository.findVersion(input.versionCode);
  if (!version) throw new AppError("NOT_FOUND", `Versi ${input.versionCode} tidak ditemukan`);

  const areas = await repository.listTemplateAreas({
    versionId: version.id,
    level: input.level,
    ...(input.parentCode ? { parentCode: input.parentCode } : {}),
  });
  if (areas.length === 0) {
    throw new AppError("VALIDATION", "Tidak ada wilayah yang cocok dengan versi/level/cakupan ini");
  }
  if (areas.length > TEMPLATE_MAX_ROWS) {
    throw new AppError(
      "VALIDATION",
      `Cakupan terlalu besar (${areas.length} baris) — persempit dengan parameter 'parent'`,
    );
  }

  return {
    filename: `template-tematik-${input.level.toLowerCase()}${input.parentCode ? `-${input.parentCode}` : ""}.xlsx`,
    rows: areas.map((area) => ({ kode: area.code, nama_wilayah: area.name, indikator_1: null })),
  };
}
