import type { AreaHit, SubmissionGeometryRepository } from "@/core/repositories/submission-geometry-repository";

/** SLS polygon of the ACTIVE Wilkerstat version that contains the point, or null. */
export async function detectArea(
  repository: SubmissionGeometryRepository,
  latitude: number,
  longitude: number,
): Promise<AreaHit | null> {
  const version = await repository.findActiveVersion();
  if (!version) return null;
  const hit = await repository.findContainingSls(version.id, latitude, longitude);
  if (!hit) return null;
  return { areaCode: hit.code, areaName: hit.name, versionCode: version.code };
}
