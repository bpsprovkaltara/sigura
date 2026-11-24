import type { AreaLevel } from "@/core/entities/area";
import type { ThematicCommitColumn, ThematicDryRunState } from "@/core/entities/thematic";
import type { JsonValue } from "@/core/entities/wilkerstat/types";

/** State dry-run in-memory (bukan tabel); diisi parser, dibaca commit. */
export interface ThematicImportStore {
  save(id: string, state: ThematicDryRunState): void;
  get(id: string): ThematicDryRunState | undefined;
  delete(id: string): void;
}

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

/** Data dataset yang dipakai bacaan rows/choropleth untuk join ke Area versi terpilih. */
export interface ThematicDatasetRef {
  id: string;
  versionId: string;
  level: AreaLevel;
}

export interface ThematicRowRecord {
  areaCode: string;
  data: JsonValue;
}

export interface ThematicAreaName {
  code: string;
  name: string;
}

export interface ThematicAreaAttrs {
  code: string;
  attrs: JsonValue | null;
}

export interface ThematicDatasetMutationRecord {
  id: string;
  name: string;
  description: string | null;
  source: string | null;
  versionId: string;
  level: AreaLevel;
  columns: JsonValue;
  createdById: string;
  createdAt: Date;
}

export interface ThematicRowWrite {
  areaCode: string;
  data: Record<string, unknown>;
}

interface AreaScope {
  versionId: string;
  level: AreaLevel;
  parentCode?: string;
}

export interface ThematicRepository {
  listDatasets(filters: { versionCode?: string; level?: AreaLevel }): Promise<ThematicDatasetRecord[]>;
  findDataset(id: string): Promise<ThematicDatasetRef | null>;
  listRows(datasetId: string): Promise<ThematicRowRecord[]>;
  findVersion(code: string): Promise<{ id: string } | null>;
  /** Nama Area untuk join nama baris dataset; hanya kode terdaftar, urutan DB (tanpa orderBy). */
  listAreaNames(input: AreaScope & { codes: string[] }): Promise<ThematicAreaName[]>;
  /** Area (code, attrs) untuk choropleth master; urutan DB (tanpa orderBy). */
  listAreaAttrs(input: AreaScope): Promise<ThematicAreaAttrs[]>;
  /** Area (code, name) untuk template unduhan; urut kode naik. */
  listTemplateAreas(input: AreaScope): Promise<ThematicAreaName[]>;
  listAreaCodes(input: { versionId: string; level?: AreaLevel }): Promise<string[]>;
  findDatasetMutation(id: string): Promise<ThematicDatasetMutationRecord | null>;
  listRowData(datasetId: string, areaCodes: string[]): Promise<ThematicRowRecord[]>;
  createDatasetWithRows(input: {
    name: string;
    description: string | null;
    source: string | null;
    versionId: string;
    level: AreaLevel;
    columns: ThematicCommitColumn[];
    createdById: string;
    rows: ThematicRowWrite[];
  }): Promise<{ id: string }>;
  replaceRows(input: { datasetId: string; rows: ThematicRowWrite[] }): Promise<void>;
  updateDataset(
    id: string,
    data: {
      name: string;
      description: string | null;
      source: string | null;
      columns: ThematicCommitColumn[];
    },
  ): Promise<ThematicDatasetMutationRecord>;
  deleteDataset(id: string): Promise<void>;
}
