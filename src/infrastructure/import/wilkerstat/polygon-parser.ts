import { AppError } from "@/core/errors/app-error";
import type { GeoJsonGeometry, JsonObject, WilkerstatPolygonLayer } from "@/core/entities/wilkerstat/types";
import { hashCodeSet, type PolygonLayerSpec } from "@/core/services/wilkerstat/datasets";
import { parseVersionCode, type WilkerstatVersionCode } from "@/core/services/wilkerstat/version-code";
import {
    countGeometryPositions,
    MAX_COORDINATE_POSITIONS_PER_FILE,
    MAX_GEOJSON_FEATURES,
    MAX_IMPORT_FILE_BYTES,
} from "@/interface-adapters/http/multipart/wilkerstat-limits";

export interface ParsedPolygonFeature {
    code: string;
    props: JsonObject;
    geometry: GeoJsonGeometry;
}

export interface ParsedPolygonLayer {
    layer: WilkerstatPolygonLayer;
    features: ParsedPolygonFeature[];
    codeSetHash: string;
}

export class WilkerstatPolygonParser {
    parse(
        buffer: Buffer,
        spec: PolygonLayerSpec,
        version: WilkerstatVersionCode,
        kabCode: string
    ): ParsedPolygonLayer {
        if (buffer.length === 0) throw validationError(`File "${spec.label}" kosong`);
        if (buffer.length > MAX_IMPORT_FILE_BYTES) {
            throw validationError(`File "${spec.label}" melebihi batas 20MB`);
        }

        const collection = parseCollection(buffer, spec.label);
        if (collection.features.length === 0) {
            throw validationError(`File "${spec.label}" tidak memuat feature`);
        }
        if (collection.features.length > MAX_GEOJSON_FEATURES) {
            throw validationError(`File "${spec.label}" melebihi ${MAX_GEOJSON_FEATURES} feature`);
        }

        const features: ParsedPolygonFeature[] = [];
        const seen = new Set<string>();
        let positions = 0;
        for (const feature of collection.features) {
            const props = (feature?.properties ?? {}) as Record<string, unknown>;
            const code = String(props[spec.codeProperty] ?? "").trim();
            if (code.length !== spec.codeLength) {
                throw validationError(
                    `Properti "${spec.codeProperty}" bernilai "${code}" di "${spec.label}" harus ${spec.codeLength} karakter`
                );
            }
            if (!code.startsWith(kabCode)) {
                throw validationError(
                    `Kode "${code}" di "${spec.label}" bukan milik kabupaten ${kabCode} — kemungkinan paket tertukar`
                );
            }
            if (seen.has(code)) {
                throw validationError(`Kode "${code}" muncul lebih dari sekali di "${spec.label}"`);
            }
            seen.add(code);
            assertPeriode(props, version, spec.label, code);

            const geometry = feature.geometry as GeoJsonGeometry | undefined;
            if (!geometry || (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon")) {
                throw validationError(
                    `Geometri "${code}" di "${spec.label}" harus Polygon atau MultiPolygon`
                );
            }
            positions += countGeometryPositions(geometry, spec.label, code);
            if (positions > MAX_COORDINATE_POSITIONS_PER_FILE) {
                throw validationError(`File "${spec.label}" melebihi batas kompleksitas total`);
            }
            features.push({ code, props: props as JsonObject, geometry });
        }

        return {
            layer: spec.layer,
            features,
            codeSetHash: hashCodeSet(features.map((feature) => feature.code)),
        };
    }
}

interface GeoJsonFeatureCollection {
    type?: string;
    features: Array<{ properties?: unknown; geometry?: unknown }>;
}

function parseCollection(buffer: Buffer, label: string): GeoJsonFeatureCollection {
    let parsed: unknown;
    try {
        parsed = JSON.parse(buffer.toString("utf8"));
    } catch {
        throw validationError(`File "${label}" bukan GeoJSON yang valid`);
    }
    const collection = parsed as GeoJsonFeatureCollection;
    if (collection?.type !== "FeatureCollection" || !Array.isArray(collection.features)) {
        throw validationError(`File "${label}" harus berupa FeatureCollection`);
    }
    return collection;
}

function assertPeriode(
    props: Record<string, unknown>,
    version: WilkerstatVersionCode,
    label: string,
    code: string
): void {
    const raw = props.periode ?? props.semester;
    if (raw === undefined || raw === null || String(raw).trim() === "") {
        throw validationError(
            `Feature "${code}" di "${label}" tidak punya properti "periode" — tidak bisa dipastikan semesternya`
        );
    }
    const periode = parseVersionCode(raw);
    if (periode.code !== version.code) {
        throw validationError(
            `File "${label}" berperiode ${periode.code}, sedangkan versi yang diimpor ${version.code}`
        );
    }
}

function validationError(message: string): AppError {
    return new AppError("VALIDATION", message);
}
