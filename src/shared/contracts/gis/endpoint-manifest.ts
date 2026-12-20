import { AppError } from "@/core/errors/app-error";
import { AREA_LEVELS, type AreaLevel } from "@/core/entities/area";

export const GIS_ENDPOINTS = {
  areas: "/api/gis/areas",
  areasList: "/api/gis/areas/list",
  areasGeojson: "/api/gis/areas/geojson",
  versions: "/api/gis/versions",
  wilkerstatVersions: "/api/gis/wilkerstat/versions",
  thematicDatasets: "/api/gis/thematic/datasets",
  thematicTemplate: "/api/gis/thematic/template",
  thematicMasterColumns: "/api/gis/thematic/master/columns",
  thematicMasterChoropleth: "/api/gis/thematic/master/choropleth",
  thematicImport: "/api/gis/thematic/import",
} as const;

export function wilkerstatMasterPath(code: string, dataset: string) {
  return `${GIS_ENDPOINTS.wilkerstatVersions}/${encodeURIComponent(code)}/masters/${encodeURIComponent(dataset)}`;
}

export function wilkerstatMasterBatchesPath(code: string, dataset: string) {
  return `${wilkerstatMasterPath(code, dataset)}/batches`;
}

export function wilkerstatSourceFilePath(batchId: string, fileId: string) {
  return `/api/gis/wilkerstat/batches/${encodeURIComponent(batchId)}/files/${encodeURIComponent(fileId)}`;
}

/** Nest `@Query()` values → `URLSearchParams`. Skips `undefined`; keeps `""` so `required()` still fails. */
export function toSearchParams(record: Record<string, string | undefined>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(record)) {
    if (value !== undefined) params.set(key, value);
  }
  return params;
}

function required(params: URLSearchParams, name: string): string {
  const value = params.get(name)?.trim();
  if (!value) throw new AppError("VALIDATION", `Query param '${name}' wajib diisi`);
  return value;
}

function optional(params: URLSearchParams, name: string): string | undefined {
  const value = params.get(name)?.trim();
  return value || undefined;
}

function areaLevel(params: URLSearchParams, requiredLevel: boolean): AreaLevel | undefined {
  const value = requiredLevel ? required(params, "level") : optional(params, "level");
  if (value && !AREA_LEVELS.includes(value as AreaLevel)) {
    throw new AppError("VALIDATION", `Level tidak valid: ${value}`);
  }
  return value as AreaLevel | undefined;
}

function positiveInteger(params: URLSearchParams, name: string, fallback: number): number {
  const value = optional(params, name);
  if (!value) return fallback;
  if (!/^\d+$/.test(value) || Number(value) < 1 || !Number.isSafeInteger(Number(value))) {
    throw new AppError("VALIDATION", `Query param '${name}' harus bilangan bulat positif`);
  }
  return Number(value);
}

export function parseAreaQuery(params: URLSearchParams) {
  return {
    version: required(params, "version"),
    level: areaLevel(params, true)!,
    parentCode: optional(params, "parent"),
  };
}

export function parseAreaPageQuery(params: URLSearchParams) {
  const q = optional(params, "q");
  if (q && q.length > 100) throw new AppError("VALIDATION", "Query param 'q' maksimal 100 karakter");

  return {
    version: required(params, "version"),
    level: areaLevel(params, false),
    parentCode: optional(params, "parent"),
    q,
    page: positiveInteger(params, "page", 1),
    pageSize: Math.min(positiveInteger(params, "pageSize", 50), 200),
  };
}

/**
 * `GET /api/gis/thematic/datasets?version=&level=`. Keduanya opsional.
 *
 * Use case mengabaikan level yang tidak dikenal; level berulang juga diabaikan
 * untuk menjaga perilaku Nest. Panjang tiap nilai tetap dibatasi.
 */
export function parseThematicDatasetsQuery(params: URLSearchParams) {
  const versions = params.getAll("version");
  const levels = params.getAll("level");
  if (versions.length > 1) {
    throw new AppError("VALIDATION", "Query param 'version' hanya boleh dikirim sekali");
  }
  if (versions.some((value) => value.length > 100) || levels.some((value) => value.length > 100)) {
    throw new AppError("VALIDATION", "Query param 'version' dan 'level' maksimal 100 karakter per nilai");
  }

  return {
    versionCode: versions[0] || undefined,
    // Nest treats a repeated level as an unrecognized filter, not as its first value.
    level: levels.length === 1 ? levels[0] || undefined : undefined,
  };
}

/** Batas panjang nilai query/path tematik pada parser di bawah (input dibatasi sebelum ke query). */
const THEMATIC_VALUE_MAX = 100;

/**
 * Nilai `@Query()` Nest apa adanya — TANPA trim: `" DESA "` adalah level tidak valid dan
 * `" "` adalah kode versi yang tidak ditemukan, bukan input kosong. Nilai berulang ditolak
 * 400 (Nest membacanya sebagai array) dan panjang tiap nilai dibatasi.
 */
function rawQueryValues(params: URLSearchParams, name: string): string[] {
  const values = params.getAll(name);
  if (values.length > 1) {
    throw new AppError("VALIDATION", `Query param '${name}' hanya boleh dikirim sekali`);
  }
  if (values.some((value) => value.length > THEMATIC_VALUE_MAX)) {
    throw new AppError("VALIDATION", `Query param '${name}' maksimal ${THEMATIC_VALUE_MAX} karakter`);
  }
  return values;
}

function rawRequired(params: URLSearchParams, name: string): string {
  const value = rawQueryValues(params, name)[0];
  if (!value) throw new AppError("VALIDATION", `Query param '${name}' wajib diisi`);
  return value;
}

function rawOptional(params: URLSearchParams, name: string): string | undefined {
  return rawQueryValues(params, name)[0] || undefined;
}

/**
 * `parent` masuk ke `Content-Disposition` pada template dan ke filter Area.
 * Hanya kode wilayah (huruf/angka/titik/underscore/strip) supaya `"` / CR/LF
 * tidak memecah header unduhan.
 */
function rawOptionalParent(params: URLSearchParams): string | undefined {
  const value = rawOptional(params, "parent");
  if (value && !/^[0-9A-Za-z._-]+$/.test(value)) {
    throw new AppError("VALIDATION", "Query param 'parent' tidak valid");
  }
  return value;
}

/** Level tematik wajib dan harus AreaLevel; pesan menyebut nilai mentah seperti Nest. */
function thematicLevel(params: URLSearchParams): AreaLevel {
  const value = rawQueryValues(params, "level")[0];
  if (value === undefined || !AREA_LEVELS.includes(value as AreaLevel)) {
    throw new AppError("VALIDATION", `Level tidak valid: ${value}`);
  }
  return value as AreaLevel;
}

/** `GET /api/gis/thematic/template?version=&level=&parent=` — versi & level wajib, parent opsional. */
export function parseThematicTemplateQuery(params: URLSearchParams) {
  return {
    versionCode: rawRequired(params, "version"),
    level: thematicLevel(params),
    parentCode: rawOptionalParent(params),
  };
}

/** `GET /api/gis/thematic/master/columns?level=` */
export function parseThematicMasterColumnsQuery(params: URLSearchParams) {
  return { level: thematicLevel(params) };
}

/** `GET /api/gis/thematic/master/choropleth?version=&level=&column=&parent=` — urutan cek sama dengan Nest. */
export function parseThematicMasterChoroplethQuery(params: URLSearchParams) {
  return {
    versionCode: rawRequired(params, "version"),
    level: thematicLevel(params),
    column: rawRequired(params, "column"),
    parentCode: rawOptionalParent(params),
  };
}

/** `GET /api/gis/thematic/datasets/:id/choropleth?column=` — column wajib (400 sebelum 404 dataset). */
export function parseThematicDatasetChoroplethQuery(params: URLSearchParams) {
  return { column: rawRequired(params, "column") };
}

/** `GET /api/gis/thematic/datasets/:id/rows?parent=` */
export function parseThematicDatasetRowsQuery(params: URLSearchParams) {
  return { parentCode: rawOptionalParent(params) };
}

/**
 * `:id` dataset pada path. Id kosong atau lebih dari 100 karakter tidak dikirim ke
 * query — Nest tetap 404 "Dataset tidak ditemukan" (bukan 400).
 */
export function parseThematicDatasetId(id: string | undefined): string {
  if (!id || id.length > THEMATIC_VALUE_MAX) {
    throw new AppError("NOT_FOUND", "Dataset tidak ditemukan");
  }
  return id;
}

function emptyToUndefined(value: string | null): string | undefined {
  return value || undefined;
}

/** `GET .../masters/:dataset?page=&pageSize=&q=&kdkab=&kdkec=&kddesa=` — angka dinormalisasi di use case seperti Nest. */
export function parseMasterRowsQuery(params: URLSearchParams) {
  return {
    page: Number(params.get("page") ?? "") || undefined,
    pageSize: Number(params.get("pageSize") ?? "") || undefined,
    q: emptyToUndefined(params.get("q")),
    kdkab: emptyToUndefined(params.get("kdkab")),
    kdkec: emptyToUndefined(params.get("kdkec")),
    kddesa: emptyToUndefined(params.get("kddesa")),
  };
}
