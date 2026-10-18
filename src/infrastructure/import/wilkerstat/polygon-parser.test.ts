import { describe, expect, test } from "vitest";
import { POLYGON_LAYERS } from "@/core/services/wilkerstat/datasets";
import { parseVersionCode } from "@/core/services/wilkerstat/version-code";
import { WilkerstatPolygonParser } from "./polygon-parser";

const parser = new WilkerstatPolygonParser();
const subSls = POLYGON_LAYERS[0];
const version = parseVersionCode("2025.2");

function payload(geometry: unknown): Buffer {
    return Buffer.from(
        JSON.stringify({
            type: "FeatureCollection",
            features: [
                {
                    type: "Feature",
                    properties: { idsubsls: "6501010001000101", periode: "2025_2" },
                    geometry,
                },
            ],
        })
    );
}

describe("WilkerstatPolygonParser", () => {
    test("menerima Polygon tertutup dengan semester ekuivalen", () => {
        const result = parser.parse(
            payload({
                type: "Polygon",
                coordinates: [[[117, 3], [117.01, 3], [117.01, 3.01], [117, 3]]],
            }),
            subSls,
            version,
            "6501"
        );

        expect(result.features).toHaveLength(1);
        expect(result.layer).toBe("SUB_SLS");
    });

    test("menolak ring yang tidak tertutup", () => {
        expect(() =>
            parser.parse(
                payload({
                    type: "Polygon",
                    coordinates: [[[117, 3], [117.01, 3], [117.01, 3.01], [117, 3.01]]],
                }),
                subSls,
                version,
                "6501"
            )
        ).toThrow("tidak tertutup");
    });

    test("menolak jenis geometri selain Polygon atau MultiPolygon", () => {
        expect(() =>
            parser.parse(payload({ type: "Point", coordinates: [117, 3] }), subSls, version, "6501")
        ).toThrow("harus Polygon atau MultiPolygon");
    });
});
