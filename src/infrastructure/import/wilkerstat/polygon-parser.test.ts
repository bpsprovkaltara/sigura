import { describe, expect, test } from "bun:test";
import { POLYGON_LAYERS } from "@/core/services/wilkerstat/datasets";
import { WilkerstatPolygonParser } from "./polygon-parser";
import { parseVersionCode } from "@/core/services/wilkerstat/version-code";

const parser = new WilkerstatPolygonParser();
const version = parseVersionCode("2025.2");
const subSlsSpec = POLYGON_LAYERS[0];
const bs2020Spec = POLYGON_LAYERS[1];

function square(offset: number) {
    const x = 117 + offset * 0.01;
    const y = 3 + offset * 0.01;
    return {
        type: "MultiPolygon" as const,
        coordinates: [
            [
                [
                    [x, y],
                    [x + 0.01, y],
                    [x + 0.01, y + 0.01],
                    [x, y + 0.01],
                    [x, y],
                ],
            ],
        ],
    };
}

function collection(
    features: Array<{ props: Record<string, unknown>; geometry?: unknown }>
): Buffer {
    return Buffer.from(
        JSON.stringify({
            type: "FeatureCollection",
            features: features.map((feature, index) => ({
                type: "Feature",
                properties: feature.props,
                geometry: feature.geometry === undefined ? square(index) : feature.geometry,
            })),
        })
    );
}

const subSlsFeature = (code: string, periode = "2025_2") => ({
    props: { idsubsls: code, periode, nmsls: "RT 001" },
});

describe("WilkerstatPolygonParser", () => {
    test("membaca FeatureCollection dan menghitung hash kode", () => {
        const parsed = parser.parse(
            collection([subSlsFeature("6501010001000100"), subSlsFeature("6501010001000200")]),
            subSlsSpec,
            version,
            "6501"
        );
        expect(parsed.layer).toBe("SUB_SLS");
        expect(parsed.features).toHaveLength(2);
        expect(parsed.codeSetHash).toHaveLength(64);
    });

    test("menolak peta semester lain", () => {
        expect(() =>
            parser.parse(
                collection([subSlsFeature("6501010001000100", "2025_1")]),
                subSlsSpec,
                version,
                "6501"
            )
        ).toThrow("berperiode 2025.1");
    });

    test("menolak feature tanpa periode", () => {
        expect(() =>
            parser.parse(
                collection([{ props: { idsubsls: "6501010001000100" } }]),
                subSlsSpec,
                version,
                "6501"
            )
        ).toThrow("periode");
    });

    test("menolak paket kabupaten yang tertukar", () => {
        expect(() =>
            parser.parse(
                collection([subSlsFeature("6502010001000100")]),
                subSlsSpec,
                version,
                "6501"
            )
        ).toThrow("bukan milik kabupaten 6501");
    });

    test("menolak panjang kode yang salah", () => {
        expect(() =>
            parser.parse(collection([subSlsFeature("65010100010001")]), subSlsSpec, version, "6501")
        ).toThrow("16 karakter");
    });

    test("menolak kode duplikat", () => {
        expect(() =>
            parser.parse(
                collection([subSlsFeature("6501010001000100"), subSlsFeature("6501010001000100")]),
                subSlsSpec,
                version,
                "6501"
            )
        ).toThrow("lebih dari sekali");
    });

    test("menolak geometri non-polygon", () => {
        expect(() =>
            parser.parse(
                collection([
                    { ...subSlsFeature("6501010001000100"), geometry: { type: "Point", coordinates: [117, 3] } },
                ]),
                subSlsSpec,
                version,
                "6501"
            )
        ).toThrow("Polygon atau MultiPolygon");
    });

    test("menolak ring yang tidak tertutup", () => {
        expect(() =>
            parser.parse(
                collection([
                    {
                        ...subSlsFeature("6501010001000100"),
                        geometry: {
                            type: "Polygon",
                            coordinates: [
                                [
                                    [117, 3],
                                    [117.01, 3],
                                    [117.01, 3.01],
                                    [117, 3.01],
                                ],
                            ],
                        },
                    },
                ]),
                subSlsSpec,
                version,
                "6501"
            )
        ).toThrow("tidak tertutup");
    });

    test("menolak file yang bukan FeatureCollection", () => {
        expect(() =>
            parser.parse(Buffer.from(JSON.stringify({ type: "Feature" })), subSlsSpec, version, "6501")
        ).toThrow("FeatureCollection");
        expect(() => parser.parse(Buffer.from("{oops"), subSlsSpec, version, "6501")).toThrow(
            "GeoJSON"
        );
    });

    test("layer BS memakai properti idbs 14 karakter", () => {
        const parsed = parser.parse(
            collection([{ props: { idbs: "6501010001001P", periode: "2025_2" } }]),
            bs2020Spec,
            version,
            "6501"
        );
        expect(parsed.layer).toBe("BS_2020");
        expect(parsed.features[0].code).toBe("6501010001001P");
    });
});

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
            subSlsSpec,
            version,
            "6501"
        );

        expect(result.features).toHaveLength(1);
        expect(result.layer).toBe("SUB_SLS");
    });
});
