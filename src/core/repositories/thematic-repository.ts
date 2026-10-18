import type { AreaLevel } from "@/core/entities/area";
import type { JsonValue } from "@/core/entities/wilkerstat/types";

export interface ThematicDatasetRecord {
  id: string;
  name: string;
  description: string | null;
  source: string | null;
  versionId: string;
  level: AreaLevel;
  columns: JsonValue;
  createdById: string;
  createdAt: Date;
  version: { code: string; status: string };
  _count: { rows: number };
}

export interface ThematicRepository {
  listDatasets(filters: { versionCode?: string; level?: AreaLevel }): Promise<ThematicDatasetRecord[]>;
}
