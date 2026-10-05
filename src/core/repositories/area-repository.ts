import type { AreaFeatureCollection, AreaLevel, AreaPageQuery, AreaRow } from "@/core/entities/area";

export interface AreaRepository {
  findVersion(code: string): Promise<{ id: string; status: string } | null>;
  list(input: { versionId: string; level: AreaLevel; parentCode?: string }): Promise<AreaRow[]>;
  listPage(input: AreaPageQuery & { versionId: string }): Promise<{ rows: AreaRow[]; total: number }>;
  geojson(input: { versionId: string; level: AreaLevel; parentCode?: string }): Promise<AreaFeatureCollection>;
}
