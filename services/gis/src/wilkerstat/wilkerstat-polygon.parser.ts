import { BadRequestException, Injectable } from "@nestjs/common";
import { Prisma, WilkerstatPolygonLayer } from "@prisma/client";
import { hashCodeSet, PolygonLayerSpec } from "./wilkerstat-datasets";
import {
    countGeometryPositions,
    MAX_COORDINATE_POSITIONS_PER_FILE,
    MAX_GEOJSON_FEATURES,
    MAX_IMPORT_FILE_BYTES,
} from "./wilkerstat-input-limits";
import { GeoJsonGeometry } from "./wilkerstat.types";
import { parseVersionCode, WilkerstatVersionCode } from "./wilkerstat-version-code";

export interface ParsedPolygonFeature {
    code: string;
    props: Prisma.InputJsonValue;
    geometry: GeoJsonGeometry;
}

export interface ParsedPolygonLayer {
    layer: WilkerstatPolygonLayer;
    features: ParsedPolygonFeature[];
    codeSetHash: string;
}

@Injectable()
export class WilkerstatPolygonParser {
    parse(
        buffer: Buffer,
        spec: PolygonLayerSpec,
        version: WilkerstatVersionCode,
        kabCode: string
    ): ParsedPolygonLayer {
        if (buffer.length === 0) {
            throw new BadRequestException(`File "${spec.label}" kosong`);
        }
        if (buffer.length > MAX_IMPORT_FILE_BYTES) {
            throw new BadRequestException(`File "${spec.label}" melebihi batas 20MB`);
        }

        const collection = parseCollection(buffer, spec.label);
        if (collection.features.length === 0) {
            throw new BadRequestException(`File "${spec.label}" tidak memuat feature`);
        }
        if (collection.features.length > MAX_GEOJSON_FEATURES) {
            throw new BadRequestException(
                `File "${spec.label}" melebihi ${MAX_GEOJSON_FEATURES} feature`
            );
        }

        const features: ParsedPolygonFeature[] = [];
        const seen = new Set<string>();
        let positions = 0;

        for (const feature of collection.features) {
            const props = (feature?.properties ?? {}) as Record<string, unknown>;
            const code = String(props[spec.codeProperty] ?? "").trim();
            if (code.length !== spec.codeLength) {
                throw new BadRequestException(
                    `Properti "${spec.codeProperty}" bernilai "${code}" di "${spec.label}" harus ${spec.codeLength} karakter`
                );
            }
            if (!code.startsWith(kabCode)) {
                throw new BadRequestException(
                    `Kode "${code}" di "${spec.label}" bukan milik kabupaten ${kabCode} — kemungkinan paket tertukar`
                );
            }
            if (seen.has(code)) {
                throw new BadRequestException(
                    `Kode "${code}" muncul lebih dari sekali di "${spec.label}"`
                );
            }
            seen.add(code);

            assertPeriode(props, version, spec.label, code);

            const geometry = feature.geometry as GeoJsonGeometry | undefined;
            if (!geometry || (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon")) {
                throw new BadRequestException(
                    `Geometri "${code}" di "${spec.label}" harus Polygon atau MultiPolygon`
                );
            }
            positions += countGeometryPositions(geometry, spec.label, code);
            if (positions > MAX_COORDINATE_POSITIONS_PER_FILE) {
                throw new BadRequestException(`File "${spec.label}" melebihi batas kompleksitas total`);
            }

            features.push({ code, props: props as Prisma.InputJsonValue, geometry });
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
        throw new BadRequestException(`File "${label}" bukan GeoJSON yang valid`);
    }
    const collection = parsed as GeoJsonFeatureCollection;
    if (collection?.type !== "FeatureCollection" || !Array.isArray(collection.features)) {
        throw new BadRequestException(`File "${label}" harus berupa FeatureCollection`);
    }
    return collection;
}

/**
 * Peta digital membawa `periode` semesternya sendiri. Dicek keras: memakai
 * peta semester lain adalah cara paling mudah merilis geometri basi tanpa ada
 * yang menyadarinya.
 */
function assertPeriode(
    props: Record<string, unknown>,
    version: WilkerstatVersionCode,
    label: string,
    code: string
): void {
    const raw = props.periode ?? props.semester;
    if (raw === undefined || raw === null || String(raw).trim() === "") {
        throw new BadRequestException(
            `Feature "${code}" di "${label}" tidak punya properti "periode" — tidak bisa dipastikan semesternya`
        );
    }
    const periode = parseVersionCode(raw);
    if (periode.code !== version.code) {
        throw new BadRequestException(
            `File "${label}" berperiode ${periode.code}, sedangkan versi yang diimpor ${version.code}`
        );
    }
}
