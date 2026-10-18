import { AppError } from "@/core/errors/app-error";
import { AREA_LEVELS, type AreaLevel } from "@/core/entities/area";

export const GIS_ENDPOINTS = {
  areas: "/api/gis/areas",
  areasList: "/api/gis/areas/list",
  areasGeojson: "/api/gis/areas/geojson",
} as const;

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
