/**
 * Client untuk SIGURA GIS service (NestJS, services/gis).
 *
 * Semua query berkunci versi wilkerstat — versi immutable, jadi
 * staleTime: Infinity (respons juga di-cache browser via header immutable).
 */
import { useQuery } from "@tanstack/react-query";

// Semua request lewat proxy /api/gis — session cookie jadi Bearer + API key
// ditempel server-side (tidak ada credential di bundle browser).
const GIS_URL = "/api/gis";

export type AreaLevel = "PROVINSI" | "KABUPATEN" | "KECAMATAN" | "DESA" | "SLS" | "SUB_SLS";

/** Urutan level drill-down (SUB_SLS di luar jalur drill). */
export const DRILL_LEVELS: AreaLevel[] = ["PROVINSI", "KABUPATEN", "KECAMATAN", "DESA", "SLS"];

export interface GisVersion {
    id: string;
    code: string;
    year: number;
    semester: number;
    status: "DRAFT" | "ACTIVE" | "ARCHIVED";
    sourceFile: string | null;
    importedAt: string | null;
}

export interface ThematicColumn {
    key: string;
    label: string;
    type: "number" | "string";
    unit?: string;
}

export interface GisDataset {
    id: string;
    name: string;
    description: string | null;
    source: string | null;
    level: AreaLevel;
    columns: ThematicColumn[];
    version: { code: string; status: string };
}

export interface ChoroplethData {
    values: Record<string, number>;
    breaks: number[];
}

export interface AreaFeatureCollection {
    type: "FeatureCollection";
    features: {
        type: "Feature";
        geometry: GeoJSON.MultiPolygon;
        properties: { code: string; name: string; level: AreaLevel };
    }[];
}

async function gisFetch<T>(path: string): Promise<T> {
    const res = await fetch(`${GIS_URL}${path}`);
    if (!res.ok) {
        throw new Error(`GIS service ${res.status}: ${await res.text()}`);
    }
    return res.json();
}

/** POST ke GIS service via proxy. body: FormData (upload) atau object (JSON). */
export async function gisPost<T>(path: string, body: FormData | object): Promise<T> {
    const isForm = body instanceof FormData;
    const res = await fetch(`${GIS_URL}${path}`, {
        method: "POST",
        headers: isForm ? undefined : { "Content-Type": "application/json" },
        body: isForm ? body : JSON.stringify(body),
    });
    if (!res.ok) {
        let msg = `GIS service ${res.status}`;
        try {
            const err = await res.json();
            msg = Array.isArray(err.message) ? err.message.join("; ") : (err.message ?? msg);
        } catch {
            /* body bukan JSON */
        }
        throw new Error(msg);
    }
    return res.json();
}

export interface ImportWilkerstatResult {
    versionId: string;
    code: string;
    status: string;
    areaCounts: Record<string, number>;
    bridgeRows: number;
}

export interface ThematicDryRunResult {
    importId: string;
    rowCount: number;
    columns: (ThematicColumn & { joinMatchRatio: number })[];
    suggestedJoinColumn: string | null;
    preview: Record<string, unknown>[];
    unmatchedCodes: string[];
}

export interface ThematicCommitResult {
    datasetId: string;
    rowCount: number;
    unmatchedCodes: string[];
    duplicateCodes: string[];
}

export function useVersions() {
    return useQuery({
        queryKey: ["gis", "versions"],
        queryFn: () => gisFetch<GisVersion[]>("/versions"),
        staleTime: 5 * 60 * 1000, // daftar versi bisa berubah (activate/import)
    });
}

export function useAreasGeoJSON(version: string | null, level: AreaLevel, parent?: string) {
    return useQuery({
        queryKey: ["gis", "geojson", version, level, parent ?? null],
        queryFn: () =>
            gisFetch<AreaFeatureCollection>(
                `/areas/geojson?version=${encodeURIComponent(version!)}&level=${level}` +
                    (parent ? `&parent=${encodeURIComponent(parent)}` : "")
            ),
        enabled: !!version,
        staleTime: Infinity, // geometri per versi immutable
    });
}

export function useDatasets(version: string | null) {
    return useQuery({
        queryKey: ["gis", "datasets", version],
        queryFn: () => gisFetch<GisDataset[]>(`/thematic/datasets?version=${encodeURIComponent(version!)}`),
        enabled: !!version,
        staleTime: 5 * 60 * 1000,
    });
}

export function useChoropleth(datasetId: string | null, column: string | null) {
    return useQuery({
        queryKey: ["gis", "choropleth", datasetId, column],
        queryFn: () =>
            gisFetch<ChoroplethData>(
                `/thematic/datasets/${datasetId}/choropleth?column=${encodeURIComponent(column!)}`
            ),
        enabled: !!datasetId && !!column,
        staleTime: Infinity, // dataset immutable setelah commit
    });
}
