import { describe, expect, test, vi } from "bun:test";
import { AppError } from "@/core/errors/app-error";
import type { PolygonFeature } from "@/core/repositories/wilkerstat-repository";
import { polygonPreview, savePolygonFeatures } from "./polygon-features";

const features: PolygonFeature[] = [
    {
        layer: "SUB_SLS",
        code: "6501010001000101",
        properties: { idsubsls: "6501010001000101" },
        geometry: { type: "Polygon", coordinates: [] },
    },
];

describe("polygon spatial repository operations", () => {
    test("stages feature metadata before setting its PostGIS geometry", async () => {
        const createMany = vi.fn(async () => ({ count: 1 }));
        const executeRaw = vi.fn(async () => 1);
        const queryRaw = vi.fn(async () => []);

        await savePolygonFeatures(
            { wilkerstatPolygonFeature: { createMany }, $executeRaw: executeRaw, $queryRaw: queryRaw } as never,
            "batch-1",
            features
        );

        expect(createMany).toHaveBeenCalledWith({
            data: [expect.objectContaining({ batchId: "batch-1", layer: "SUB_SLS", code: "6501010001000101" })],
        });
        expect(executeRaw).toHaveBeenCalledTimes(1);
    });

    test("returns a GeoJSON feature collection from the requested current package layer", async () => {
        const queryRaw = vi.fn(async () => [
            {
                collection: {
                    type: "FeatureCollection",
                    features: [{ type: "Feature", geometry: null, properties: { code: "6501010001000101" } }],
                },
            },
        ]);

        await expect(polygonPreview({ $queryRaw: queryRaw } as never, "batch-1", "SUB_SLS")).resolves.toEqual({
            type: "FeatureCollection",
            features: [{ type: "Feature", geometry: null, properties: { code: "6501010001000101" } }],
        });
        expect(queryRaw).toHaveBeenCalledTimes(1);
    });

    test("rejects the whole package when PostGIS finds an invalid geometry", async () => {
        await expect(
            savePolygonFeatures(
                {
                    wilkerstatPolygonFeature: { createMany: vi.fn(async () => ({ count: 1 })) },
                    $executeRaw: vi.fn(async () => 1),
                    $queryRaw: vi.fn(async () => [{ layer: "SUB_SLS", code: "6501010001000101" }]),
                } as never,
                "batch-1",
                features
            )
        ).rejects.toMatchObject<AppError>({ code: "VALIDATION" });
    });
});
