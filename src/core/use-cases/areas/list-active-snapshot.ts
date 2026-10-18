import type { OperationalArea } from "@/core/repositories/area-repository";
import type { AreaRepository } from "@/core/repositories/area-repository";

export async function listActiveAreaSnapshot(
  repository: AreaRepository,
): Promise<{ versionCode: string | null; areas: OperationalArea[] }> {
  const version = await repository.findActiveVersion();
  if (!version) return { versionCode: null, areas: [] };
  return { versionCode: version.code, areas: await repository.listOperational(version.id) };
}
