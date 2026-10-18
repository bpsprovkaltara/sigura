export const AREA_LEVELS = ["PROVINSI", "KABUPATEN", "KECAMATAN", "DESA", "SLS", "SUB_SLS"] as const;

export type AreaLevel = (typeof AREA_LEVELS)[number];

export interface AreaRow {
  code: string;
  name: string;
  level: AreaLevel;
  parentCode: string | null;
  attrs: unknown;
}

export interface AreaFeatureCollection {
  type: "FeatureCollection";
  features: unknown[];
}

export interface AreaPageQuery {
  level?: AreaLevel;
  parentCode?: string;
  q?: string;
  page: number;
  pageSize: number;
}
