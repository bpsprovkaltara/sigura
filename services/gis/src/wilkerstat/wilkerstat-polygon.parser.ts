import { Injectable } from "@nestjs/common";
import type { Prisma, WilkerstatPolygonLayer } from "@prisma/client";
import {
    WilkerstatPolygonParser as CoreWilkerstatPolygonParser,
    type ParsedPolygonLayer as CoreParsedPolygonLayer,
} from "@/infrastructure/import/wilkerstat/polygon-parser";
import type { PolygonLayerSpec } from "./wilkerstat-datasets";
import type { GeoJsonGeometry } from "./wilkerstat.types";
import type { WilkerstatVersionCode } from "./wilkerstat-version-code";

export interface ParsedPolygonFeature {
    code: string;
    props: Prisma.InputJsonValue;
    geometry: GeoJsonGeometry;
}

export interface ParsedPolygonLayer extends Omit<CoreParsedPolygonLayer, "layer" | "features"> {
    layer: WilkerstatPolygonLayer;
    features: ParsedPolygonFeature[];
}

/** Nest adapter; all parsing and validation live in the framework-neutral parser. */
@Injectable()
export class WilkerstatPolygonParser {
    private readonly parser = new CoreWilkerstatPolygonParser();

    parse(
        buffer: Buffer,
        spec: PolygonLayerSpec,
        version: WilkerstatVersionCode,
        kabCode: string
    ): ParsedPolygonLayer {
        return this.parser.parse(buffer, spec, version, kabCode) as unknown as ParsedPolygonLayer;
    }
}
