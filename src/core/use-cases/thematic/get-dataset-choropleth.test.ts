import { describe, expect, test } from "bun:test";
import { toCategoryValue, toNumericValue } from "./choropleth-values";
import { getDatasetChoropleth } from "./get-dataset-choropleth";
import { quantileBreaks } from "./quantile-breaks";

describe("toNumericValue", () => {
  test.each([
    [12, 12],
    ["12", 12],
    [" 7 ", 7],
    [true, 1],
    [[], 0],
    [null, null],
    [undefined, null],
    ["", null],
    ["abc", null],
    [{}, null],
  ])("koersi %j → %j (aturan yang sama dengan Nest choropleth)", (raw, expected) => {
    expect(toNumericValue(raw)).toBe(expected);
  });
});

describe("toCategoryValue", () => {
  test("null/undefined/'' dibuang; selain itu String(raw)", () => {
    expect(toCategoryValue(null)).toBeNull();
    expect(toCategoryValue(undefined)).toBeNull();
    expect(toCategoryValue("")).toBeNull();
    expect(toCategoryValue("Perkotaan")).toBe("Perkotaan");
    expect(toCategoryValue(3)).toBe("3");
  });
});

describe("quantileBreaks", () => {
  test("tanpa nilai → VALIDATION 'Tidak ada nilai numerik untuk kolom ini'", () => {
    expect(() => quantileBreaks({})).toThrowError(expect.objectContaining({ code: "VALIDATION", message: "Tidak ada nilai numerik untuk kolom ini" }));
  });

  test.each([
    [{ a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8, i: 9, j: 10 }, [1, 3, 5, 7, 9, 10]],
    [{ a: 10, b: 20, c: 30, d: 40, e: 50 }, [10, 20, 30, 40, 50, 50]],
    [{ a: 5, b: 5, c: 7 }, [5, 5, 5, 5, 7, 7]],
    [{ a: 42 }, [42, 42, 42, 42, 42, 42]],
  ])("5 kelas [min, p20, p40, p60, p80, max] untuk %j", (values, breaks) => {
    expect(quantileBreaks(values)).toEqual({ values, breaks });
  });

  test("nilai tidak diurutkan di input tetap diurutkan untuk breaks", () => {
    expect(quantileBreaks({ x: 50, y: 10, z: 30 }).breaks).toEqual([10, 10, 30, 30, 50, 50]);
  });
});

describe("getDatasetChoropleth", () => {
  const dataset = { id: "dataset-1", versionId: "version-1", level: "DESA" as const };

  function fakeRepository(input: { dataset?: typeof dataset | null; rows?: Array<{ areaCode: string; data: unknown }> }) {
    const findCalls: string[] = [];
    const repository = {
      findDataset: async (id: string) => {
        findCalls.push(id);
        return input.dataset === null ? null : input.dataset ?? dataset;
      },
      listRows: async () => (input.rows ?? []).map((row) => ({ areaCode: row.areaCode, data: row.data as never })),
    };
    return { repository, findCalls };
  }

  test("column kosong → VALIDATION sebelum dataset dicari (urutan Nest)", async () => {
    const { repository, findCalls } = fakeRepository({ dataset: null });

    await expect(getDatasetChoropleth(repository, { datasetId: "dataset-1", column: "" })).rejects.toMatchObject({
      code: "VALIDATION",
      message: "Query param 'column' wajib diisi",
    });
    expect(findCalls).toEqual([]);
  });

  test("dataset tak dikenal → NOT_FOUND 'Dataset tidak ditemukan'", async () => {
    const { repository } = fakeRepository({ dataset: null });

    await expect(getDatasetChoropleth(repository, { datasetId: "dataset-x", column: "jumlah" })).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: "Dataset tidak ditemukan",
    });
  });

  test("hanya nilai numerik yang dihitung; nilai non-numerik dibuang, bukan 0", async () => {
    const { repository } = fakeRepository({
      rows: [
        { areaCode: "a", data: { jumlah: 10 } },
        { areaCode: "b", data: { jumlah: "20" } },
        { areaCode: "c", data: { jumlah: null } },
        { areaCode: "d", data: { jumlah: "" } },
        { areaCode: "e", data: { jumlah: "n/a" } },
        { areaCode: "f", data: {} },
      ],
    });

    const result = await getDatasetChoropleth(repository, { datasetId: "dataset-1", column: "jumlah" });

    expect(result).toEqual({ values: { a: 10, b: 20 }, breaks: [10, 10, 10, 20, 20, 20], column: "jumlah" });
  });

  test("tanpa nilai numerik untuk kolom → VALIDATION", async () => {
    const { repository } = fakeRepository({ rows: [{ areaCode: "a", data: { jumlah: "-" } }] });

    await expect(getDatasetChoropleth(repository, { datasetId: "dataset-1", column: "jumlah" })).rejects.toMatchObject({
      code: "VALIDATION",
      message: "Tidak ada nilai numerik untuk kolom ini",
    });
  });
});
