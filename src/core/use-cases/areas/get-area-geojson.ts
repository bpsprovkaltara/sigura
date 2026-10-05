import { AppError } from "@/core/errors/app-error";
import type { AreaFeatureCollection, AreaLevel } from "@/core/entities/area";
import type { AreaRepository } from "@/core/repositories/area-repository";

export async function getAreaGeojson(
  repository: AreaRepository,
  input: { version: string; level: AreaLevel; parentCode?: string },
): Promise<{ featureCollection: AreaFeatureCollection; cacheable: boolean }> {
  const version = await repository.findVersion(input.version);
  if (!version) throw new AppError("NOT_FOUND", `Versi ${input.version} tidak ditemukan`);
  return {
    featureCollection: await repository.geojson({ ...input, versionId: version.id }),
    cacheable: version.status !== "DRAFT",
  };
}
