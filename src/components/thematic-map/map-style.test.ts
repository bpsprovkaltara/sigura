import { describe, expect, test } from "bun:test";
import type { AreaFeatureCollection } from "@/lib/gis-client";
import { CATEGORY_COLORS, COLORS, NO_DATA_COLOR, boundsOf, buildCategoricalFillColor, buildNumericFillColor } from "./map-style";
import { computeStats } from "./ThematicStats";

describe("buildNumericFillColor", () => {
  test("threshold kembar di-dedupe supaya step tetap strictly ascending", () => {
    expect(buildNumericFillColor([0, 10, 10, 20, 30, 40])).toEqual([
      "case",
      ["==", ["feature-state", "value"], null],
      NO_DATA_COLOR,
      ["step", ["feature-state", "value"], COLORS[0], 10, COLORS[1], 20, COLORS[3], 30, COLORS[4]],
    ]);
  });

  test("semua break sama → satu warna tengah", () => {
    expect(buildNumericFillColor([5, 5, 5, 5, 5, 5])[3]).toBe(COLORS[2]);
  });
});

describe("buildCategoricalFillColor", () => {
  test("tanpa kategori → warna tanpa data", () => {
    expect(buildCategoricalFillColor([])).toBe(NO_DATA_COLOR);
  });

  test("palet di-cycle setelah 10 kategori", () => {
    const categories = Array.from({ length: 11 }, (_, i) => `k${i}`);
    const matched = buildCategoricalFillColor(categories)[3] as unknown[];
    expect(matched[3]).toBe(matched[23]);
    expect(matched.at(-1)).toBe(NO_DATA_COLOR);
  });
});

describe("boundsOf", () => {
  const polygon = (coords: number[][]) => ({ type: "Polygon", coordinates: [coords] });
  const fc = (geometries: object[]) =>
    ({ type: "FeatureCollection", features: geometries.map((geometry) => ({ type: "Feature", geometry, properties: {} })) }) as unknown as AreaFeatureCollection;

  test("mencakup Polygon dan MultiPolygon; koleksi kosong → null", () => {
    const bounds = boundsOf(
      fc([polygon([[117, 3], [118, 4]]), { type: "MultiPolygon", coordinates: [[[[116, 2], [116.5, 2.5]]]] }])
    );
    expect(bounds?.toArray()).toEqual([[116, 2], [118, 4]]);
    expect(boundsOf(fc([]))).toBeNull();
  });
});

describe("computeStats", () => {
  test("numerik: min/maks/rata-rata/total dan top-5 dengan nama wilayah", () => {
    const values = { a: 1, b: 6, c: 3, d: 4, e: 5, f: 2 };
    const stats = computeStats({ values, breaks: [] }, null, new Map([["b", "Bulungan"]]));
    expect(stats).toMatchObject({ kind: "numeric", min: 1, max: 6, avg: 3.5, total: 21 });
    expect(stats?.kind === "numeric" && stats.top5.map((t) => t.name)).toEqual(["Bulungan", "e", "d", "c", "f"]);
  });

  test("kategorik: hitungan per kategori terurut menurun; tanpa nilai → null", () => {
    const categorical = { kind: "categorical" as const, column: "k", values: { a: "X", b: "Y", c: "Y" }, categories: ["X", "Y"] };
    // Warna mengikuti indeks di `categories` (sama dengan legend/peta), bukan peringkat jumlah.
    expect(computeStats(null, categorical, new Map())).toEqual({
      kind: "categorical",
      counts: [
        { category: "Y", count: 2, color: CATEGORY_COLORS[1] },
        { category: "X", count: 1, color: CATEGORY_COLORS[0] },
      ],
    });
    expect(computeStats({ values: {}, breaks: [] }, null, new Map())).toBeNull();
    expect(computeStats(null, null, new Map())).toBeNull();
  });

  test("kategorik: nilai di luar daftar categories berwarna tanpa data, seperti di peta", async () => {
    const categorical = { kind: "categorical" as const, column: "k", values: { a: "Z" }, categories: ["X"] };
    expect(computeStats(null, categorical, new Map())).toMatchObject({ counts: [{ category: "Z", color: NO_DATA_COLOR }] });
  });
});
