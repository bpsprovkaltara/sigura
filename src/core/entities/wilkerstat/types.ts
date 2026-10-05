export type AreaLevel = "PROVINSI" | "KABUPATEN" | "KECAMATAN" | "DESA" | "SLS" | "SUB_SLS";

export type WilkerstatDataset =
  | "MFD"
  | "MSUBSLS"
  | "MBS_BS2020"
  | "MBS_BS2010"
  | "HIRARKI_SLS"
  | "POLYGON";

export type WilkerstatPolygonLayer = "SUB_SLS" | "BS_2020" | "BS_2010";

export type JsonScalar = string | number | boolean | null;
export type JsonValue = JsonScalar | JsonObject | JsonValue[];
export interface JsonObject {
  [key: string]: JsonValue;
}

export interface GeoJsonGeometry {
  type: "Polygon" | "MultiPolygon";
  coordinates: unknown[];
}

export interface GeoJsonFeature {
  type: "Feature";
  geometry: GeoJsonGeometry | null;
  properties: JsonObject;
}

export interface GeoJsonFeatureCollection {
  type: "FeatureCollection";
  features: GeoJsonFeature[];
}

export interface ProjectedWilkerstatArea {
  level: AreaLevel;
  code: string;
  parentCode: string | null;
  name: string;
  attrs?: JsonObject;
}

export interface WilkerstatReleaseResult {
  versionCode: string;
  status: "ACTIVE";
  areaCounts: Record<string, number>;
  correspondences: number;
  archivedVersionCode: string | null;
}
