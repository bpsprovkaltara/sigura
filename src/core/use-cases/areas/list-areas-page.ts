import { AppError } from "@/core/errors/app-error";
import type { AreaPageQuery, AreaRow } from "@/core/entities/area";
import type { AreaRepository } from "@/core/repositories/area-repository";

export async function listAreasPage(
  repository: AreaRepository,
  input: AreaPageQuery & { version: string },
): Promise<{ rows: AreaRow[]; total: number }> {
  const version = await repository.findVersion(input.version);
  if (!version) throw new AppError("NOT_FOUND", `Versi ${input.version} tidak ditemukan`);
  return repository.listPage({
    versionId: version.id,
    level: input.level,
    parentCode: input.parentCode,
    q: input.q,
    page: Math.max(1, input.page || 1),
    pageSize: Math.min(200, Math.max(1, input.pageSize || 50)),
  });
}
