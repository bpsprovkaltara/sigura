import type { AreaFeatureCollection, AreaLevel, AreaPageQuery, AreaRow } from "@/core/entities/area";

export interface OperationalArea {
  code: string;
  name: string;
  level: AreaLevel;
  parentCode: string | null;
}

export interface AreaRepository {
  findVersion(code: string): Promise<{ id: string; status: string } | null>;
  findActiveVersion(): Promise<{ id: string; code: string } | null>;
  list(input: { versionId: string; level: AreaLevel; parentCode?: string }): Promise<AreaRow[]>;
  listOperational(versionId: string): Promise<OperationalArea[]>;
  listPage(input: AreaPageQuery & { versionId: string }): Promise<{ rows: AreaRow[]; total: number }>;
  geojson(input: { versionId: string; level: AreaLevel; parentCode?: string }): Promise<AreaFeatureCollection>;
}
