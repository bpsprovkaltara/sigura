import { AREA_LEVELS, type AreaLevel } from "@/core/entities/area";
import type { ThematicDatasetRecord, ThematicRepository } from "@/core/repositories/thematic-repository";

export function listDatasets(
  repository: Pick<ThematicRepository, "listDatasets">,
  input: { versionCode?: string; level?: string },
): Promise<ThematicDatasetRecord[]> {
  const level = input.level && AREA_LEVELS.includes(input.level as AreaLevel) ? (input.level as AreaLevel) : undefined;
  return repository.listDatasets({ versionCode: input.versionCode, level });
}
