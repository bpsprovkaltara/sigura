import { describe, expect, test } from "bun:test";
import type { AreaLevel } from "@/core/entities/area";
import type { ThematicRepository } from "@/core/repositories/thematic-repository";
import { getDatasetRows } from "./get-dataset-rows";

type Repository = Pick<ThematicRepository, "findDataset" | "listRows" | "listAreaNames">;
type DatasetRef = { id: string; versionId: string; level: AreaLevel };

const dataset: DatasetRef = { id: "dataset-1", versionId: "version-1", level: "DESA" };

function fakeRepository(input: {
  dataset?: DatasetRef | null;
  rows?: Array<{ areaCode: string; data: unknown }>;
  areas?: Array<{ code: string; name: string; parentCode: string | null }>;
} = {}) {
  const rows = input.rows ?? [];
  const areas = input.areas ?? [];
  const calls: Array<Parameters<Repository["listAreaNames"]>[0]> = [];
  const repository: Repository = {
    findDataset: async (id) => (!input.dataset || input.dataset.id !== id ? null : input.dataset),
    listRows: async (datasetId) => {
      expect(datasetId).toBe(dataset.id);
      return rows.map((row) => ({ areaCode: row.areaCode, data: row.data as never }));
    },
    listAreaNames: async (scope) => {
      calls.push(scope);
      return areas
        .filter((area) => scope.codes.includes(area.code) && (!scope.parentCode || area.parentCode === scope.parentCode))
        .map((area) => ({ code: area.code, name: area.name }));
    },
  };
  return { repository, calls };
}

describe("getDatasetRows", () => {
  test("dataset tak dikenal → NOT_FOUND, baris tidak dibaca", async () => {
    const { repository, calls } = fakeRepository({ dataset: null, rows: [{ areaCode: "6501001", data: { a: 1 } }] });

    await expect(getDatasetRows(repository, { datasetId: "dataset-x" })).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: "Dataset tidak ditemukan",
    });
    expect(calls).toEqual([]);
  });

  test("tanpa parent → semua baris; nama dari Area, kode tanpa Area memakai kode sebagai nama", async () => {
    const { repository, calls } = fakeRepository({
      dataset,
      rows: [
        { areaCode: "6501001", data: { jumlah: 10 } },
        { areaCode: "9999999", data: { jumlah: 20 } },
      ],
      areas: [
        { code: "6501001", name: "Desa A", parentCode: "650100" },
        { code: "6501002", name: "Desa B", parentCode: "650100" },
      ],
    });

    const result = await getDatasetRows(repository, { datasetId: "dataset-1" });

    expect(result).toEqual([
      { areaCode: "6501001", name: "Desa A", data: { jumlah: 10 } },
      { areaCode: "9999999", name: "9999999", data: { jumlah: 20 } },
    ]);
    expect(calls).toEqual([{ versionId: "version-1", level: "DESA", codes: ["6501001", "9999999"] }]);
  });

  test("join nama memakai versi dan level dataset, bukan versi terbaru", async () => {
    const { repository, calls } = fakeRepository({
      dataset: { ...dataset, versionId: "version-2025-2", level: "SLS" },
    });

    await getDatasetRows(repository, { datasetId: "dataset-1" });

    expect(calls[0]).toMatchObject({ versionId: "version-2025-2", level: "SLS" });
  });

  test("parent → hanya baris yang Area-nya ber-parent kode itu, filter diteruskan ke query nama", async () => {
    const { repository, calls } = fakeRepository({
      dataset,
      rows: [
        { areaCode: "6501001", data: { jumlah: 10 } },
        { areaCode: "6502001", data: { jumlah: 20 } },
        { areaCode: "9999999", data: { jumlah: 30 } },
      ],
      areas: [
        { code: "6501001", name: "Desa A", parentCode: "650100" },
        { code: "6502001", name: "Desa C", parentCode: "650200" },
      ],
    });

    const result = await getDatasetRows(repository, { datasetId: "dataset-1", parentCode: "650100" });

    expect(result).toEqual([{ areaCode: "6501001", name: "Desa A", data: { jumlah: 10 } }]);
    expect(calls[0]).toMatchObject({ parentCode: "650100" });
  });
});
