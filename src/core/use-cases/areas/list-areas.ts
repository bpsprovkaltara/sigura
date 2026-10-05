import { AppError } from "@/core/errors/app-error";
import type { AreaLevel, AreaRow } from "@/core/entities/area";
import type { AreaRepository } from "@/core/repositories/area-repository";

export async function listAreas(
  repository: AreaRepository,
  input: { version: string; level: AreaLevel; parentCode?: string },
): Promise<AreaRow[]> {
  const version = await repository.findVersion(input.version);
  if (!version) throw new AppError("NOT_FOUND", `Versi ${input.version} tidak ditemukan`);
  return repository.list({ ...input, versionId: version.id });
}
