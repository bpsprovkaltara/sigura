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

/** Urutan level drill-down peta tematik, sampai SUB_SLS. */
export const DRILL_LEVELS: AreaLevel[] = ["PROVINSI", "KABUPATEN", "KECAMATAN", "DESA", "SLS", "SUB_SLS"];

export type VersionStatus = "DRAFT" | "ACTIVE" | "ARCHIVED" | "CANCELLED";

export interface GisVersion {
    id: string;
    code: string;
    year: number;
    semester: number;
    status: VersionStatus;
    legacy: boolean;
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
    _count: { rows: number };
}

export type MasterColumnKind = "numeric" | "categorical";

export interface MasterColumnDef {
    key: string;
    label: string;
    kind: MasterColumnKind;
}

export interface NumericChoropleth {
    kind: "numeric";
    column: string;
    values: Record<string, number>;
    breaks: number[];
}

export interface CategoricalChoropleth {
    kind: "categorical";
    column: string;
    values: Record<string, string>;
    categories: string[];
}

export type MasterChoropleth = NumericChoropleth | CategoricalChoropleth;

export interface DatasetRow {
    areaCode: string;
    name: string;
    data: Record<string, unknown>;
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

/** Kabupaten/kota Kaltara — cermin REQUIRED_KABUPATEN_CODES di services/gis. */
export const KABUPATEN = [
    { code: "6501", name: "Malinau" },
    { code: "6502", name: "Bulungan" },
    { code: "6503", name: "Tana Tidung" },
    { code: "6504", name: "Nunukan" },
    { code: "6571", name: "Tarakan" },
] as const;

/** Slug dataset master — cermin MASTER_DATASETS di services/gis. */
export const MASTER_DATASETS = [
    { slug: "mfd", dataset: "MFD", label: "Master File Desa" },
    { slug: "msubsls", dataset: "MSUBSLS", label: "Master Sub SLS" },
    { slug: "mbs-bs2020", dataset: "MBS_BS2020", label: "Master BS 2020" },
    { slug: "mbs-bs2010", dataset: "MBS_BS2010", label: "Master BS 2010" },
    { slug: "hirarki-sls", dataset: "HIRARKI_SLS", label: "Hirarki Sub SLS" },
] as const;

export type MasterDatasetSlug = (typeof MASTER_DATASETS)[number]["slug"];

export const POLYGON_LAYERS = ["SUB_SLS", "BS_2020", "BS_2010"] as const;
export type PolygonLayer = (typeof POLYGON_LAYERS)[number];

export interface SlotView {
    dataset: string;
    scopeCode: string;
    label: string;
    present: boolean;
    requiredForRelease: boolean;
    locked: boolean;
    lockReason: string | null;
    batchId: string | null;
    rowCount: number | null;
    importedAt: string | null;
    stats: Record<string, unknown> | null;
}

export interface ReadinessCheck {
    id: string;
    label: string;
    status: "PASS" | "FAIL" | "PENDING";
    detail: string;
}

export interface ReadinessReport {
    version: GisVersion;
    slots: SlotView[];
    checks: ReadinessCheck[];
    warnings: { scope: string; kind: string; count: number; sample: string[] }[];
    blockers: string[];
    releasable: boolean;
}

export interface MasterRow {
    id: string;
    code: string;
    kdkab: string;
    kdkec: string;
    kddesa: string;
    name: string;
    data: Record<string, unknown>;
}

export interface MasterRowsResult {
    batchId: string;
    dataset: string;
    page: number;
    pageSize: number;
    total: number;
    rows: MasterRow[];
}

export interface ImportBatch {
    id: string;
    dataset: string;
    scopeCode: string;
    rowCount: number;
    importedAt: string;
    importedById: string;
    supersededAt: string | null;
    current: boolean;
    stats: Record<string, unknown> | null;
    files: { id: string; originalName: string; byteSize: number; sha256: string; available: boolean }[];
}

export interface ReleaseResult {
    versionCode: string;
    status: "ACTIVE";
    areaCounts: Record<string, number>;
    correspondences: number;
    archivedVersionCode: string | null;
}

/** Baris datatable master (/areas/list) — level termasuk BLOK_SENSUS, string bebas (bukan AreaLevel union). */
export interface AreaListRow {
    code: string;
    name: string;
    level: string;
    parentCode: string | null;
    attrs: Record<string, unknown> | null;
}

export interface AreaListResult {
    rows: AreaListRow[];
    total: number;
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
    mode: "new" | "append";
}

export function useVersions() {
    return useQuery({
        queryKey: ["gis", "versions"],
        queryFn: () => gisFetch<GisVersion[]>("/versions"),
        staleTime: 5 * 60 * 1000, // daftar versi bisa berubah (activate/import)
    });
}

export interface AreaRow {
    code: string;
    name: string;
    level: AreaLevel;
    parentCode: string | null;
    attrs: Record<string, unknown> | null;
}

/** List area tanpa geom/paginasi (GET /areas) — untuk join nama di datatable master (bukan browsing besar). */
export function useAreaFullList(version: string | null, level: AreaLevel, parent?: string) {
    return useQuery({
        queryKey: ["gis", "areas-full", version, level, parent ?? null],
        queryFn: () =>
            gisFetch<AreaRow[]>(
                `/areas?version=${encodeURIComponent(version!)}&level=${level}` +
                    (parent ? `&parent=${encodeURIComponent(parent)}` : "")
            ),
        enabled: !!version,
        staleTime: Infinity, // Area per versi immutable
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

/**
 * Detail versi: matriks slot + hasil cross-check. Dihitung ulang server-side
 * tiap kali dipanggil, jadi staleTime 0 — tiap import mengubah hasilnya.
 */
export function useVersionDetail(code: string | null) {
    return useQuery({
        queryKey: ["gis", "wilkerstat-detail", code],
        queryFn: () =>
            gisFetch<ReadinessReport>(`/wilkerstat/versions/${encodeURIComponent(code!)}`),
        enabled: !!code,
        staleTime: 0,
    });
}

export function useMasterRows(params: {
    version: string | null;
    dataset: string;
    page: number;
    pageSize?: number;
    q?: string;
    kdkab?: string;
    kdkec?: string;
    kddesa?: string;
}) {
    const { version, dataset, page, pageSize = 50, q, kdkab, kdkec, kddesa } = params;
    return useQuery({
        queryKey: ["gis", "master-rows", version, dataset, page, pageSize, q ?? "", kdkab ?? "", kdkec ?? "", kddesa ?? ""],
        queryFn: () => {
            const sp = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
            if (q) sp.set("q", q);
            if (kdkab) sp.set("kdkab", kdkab);
            if (kdkec) sp.set("kdkec", kdkec);
            if (kddesa) sp.set("kddesa", kddesa);
            return gisFetch<MasterRowsResult>(
                `/wilkerstat/versions/${encodeURIComponent(version!)}/masters/${dataset}?${sp}`
            );
        },
        enabled: !!version,
        retry: false, // 404 = slot belum diimpor, bukan kegagalan sementara
        placeholderData: (prev) => prev,
    });
}

export function useMasterBatches(version: string | null, dataset: string) {
    return useQuery({
        queryKey: ["gis", "master-batches", version, dataset],
        queryFn: () =>
            gisFetch<ImportBatch[]>(
                `/wilkerstat/versions/${encodeURIComponent(version!)}/masters/${dataset}/batches`
            ),
        enabled: !!version,
        staleTime: 0,
    });
}

export function usePolygonPreview(version: string | null, kabCode: string | null, layer: PolygonLayer) {
    return useQuery({
        queryKey: ["gis", "polygon-preview", version, kabCode, layer],
        queryFn: () =>
            gisFetch<GeoJSON.FeatureCollection>(
                `/wilkerstat/versions/${encodeURIComponent(version!)}/polygon/${kabCode}/preview?layer=${layer}`
            ),
        enabled: !!version && !!kabCode,
        retry: false,
        staleTime: Infinity, // batch polygon immutable
    });
}

/** URL unduh file sumber — dipakai langsung sebagai href. */
export function sourceFileUrl(batchId: string, fileId: string): string {
    return `${GIS_URL}/wilkerstat/batches/${batchId}/files/${fileId}`;
}

/** Datatable master (/wilkerstat/master) — fetch bertahap per (versi, level, parent, q, page). */
export function useAreaList(params: {
    version: string | null;
    level?: string;
    parent?: string;
    q?: string;
    page: number;
    pageSize?: number;
}) {
    const { version, level, parent, q, page, pageSize = 50 } = params;
    return useQuery({
        queryKey: ["gis", "area-list", version, level ?? null, parent ?? null, q ?? "", page, pageSize],
        queryFn: () => {
            const sp = new URLSearchParams({ version: version!, page: String(page), pageSize: String(pageSize) });
            if (level) sp.set("level", level);
            if (parent) sp.set("parent", parent);
            if (q) sp.set("q", q);
            return gisFetch<AreaListResult>(`/areas/list?${sp.toString()}`);
        },
        enabled: !!version,
        placeholderData: (prev) => prev, // ganti halaman/filter tak nge-flash kosong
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

/** PATCH/DELETE ke GIS service via proxy (rename/hapus dataset). */
export async function gisMutate<T>(
    path: string,
    method: "PATCH" | "DELETE",
    body?: object
): Promise<T> {
    const res = await fetch(`${GIS_URL}${path}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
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

/** Kolom master wilkerstat yang meaningful untuk level tertentu (peta tematik dasar). */
export function useMasterColumns(level: AreaLevel | null) {
    return useQuery({
        queryKey: ["gis", "master-columns", level],
        queryFn: () => gisFetch<MasterColumnDef[]>(`/thematic/master/columns?level=${level}`),
        enabled: !!level,
        staleTime: Infinity, // daftar kolom statis per level
    });
}

/** Choropleth dari Area.attrs master (bukan ThematicRow) — dataset sentinel "Master Wilkerstat". */
export function useMasterChoropleth(
    version: string | null,
    level: AreaLevel | null,
    column: string | null,
    parent?: string
) {
    return useQuery({
        queryKey: ["gis", "master-choropleth", version, level, column, parent ?? null],
        queryFn: () =>
            gisFetch<MasterChoropleth>(
                `/thematic/master/choropleth?version=${encodeURIComponent(version!)}&level=${level}&column=${encodeURIComponent(column!)}` +
                    (parent ? `&parent=${encodeURIComponent(parent)}` : "")
            ),
        enabled: !!version && !!level && !!column,
        staleTime: Infinity, // versi wilkerstat immutable
    });
}

/** Baris dataset + nama wilayah — tab datatable peta tematik. */
export function useDatasetRows(datasetId: string | null, parent?: string) {
    return useQuery({
        queryKey: ["gis", "dataset-rows", datasetId, parent ?? null],
        queryFn: () =>
            gisFetch<DatasetRow[]>(
                `/thematic/datasets/${datasetId}/rows` + (parent ? `?parent=${encodeURIComponent(parent)}` : "")
            ),
        enabled: !!datasetId,
        staleTime: 60 * 1000,
    });
}

/** URL unduh template xlsx (kode+nama wilayah terisi dari master) — dipakai langsung sebagai href. */
export function thematicTemplateUrl(version: string, level: AreaLevel, parent?: string): string {
    return (
        `${GIS_URL}/thematic/template?version=${encodeURIComponent(version)}&level=${level}` +
        (parent ? `&parent=${encodeURIComponent(parent)}` : "")
    );
}
