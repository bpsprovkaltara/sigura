import { AreaLevel, Prisma } from "@prisma/client";

export interface GeoJsonGeometry {
    type: "Polygon" | "MultiPolygon";
    coordinates: unknown[];
}

/**
 * Baris hierarki tanpa geometri: geom SUB_SLS disalin di dalam database dari
 * batch polygon, dan geom parent di-dissolve dari situ.
 */
export interface ProjectedWilkerstatArea {
    level: AreaLevel;
    code: string;
    parentCode: string | null;
    name: string;
    attrs?: Prisma.InputJsonValue;
}

export interface WilkerstatReleaseResult {
    versionCode: string;
    status: "ACTIVE";
    areaCounts: Record<string, number>;
    correspondences: number;
    archivedVersionCode: string | null;
}
