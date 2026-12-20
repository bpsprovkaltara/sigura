import { describe, expect, test } from "bun:test";
import { getMasterChoropleth } from "./get-master-choropleth";
import { listMasterColumns } from "./list-master-columns";

describe("listMasterColumns", () => {
  test("DESA → tiga kolom kategorik (cermin MASTER_COLUMNS Nest)", () => {
    expect(listMasterColumns("DESA")).toEqual([
      { key: "klas", label: "Klasifikasi", kind: "categorical" },
      { key: "status_desa", label: "Status Desa", kind: "categorical" },
      { key: "status_pem", label: "Status Pemerintahan", kind: "categorical" },
    ]);
  });

  test("SLS → tujuh kolom numerik dan kategorik", () => {
    const columns = listMasterColumns("SLS");
    expect(columns.map((column) => `${column.key}:${column.kind}`)).toEqual([
      "muatan:numeric",
      "luas:numeric",
      "kk:numeric",
      "jumlah_kk:numeric",
      "bstt:numeric",
      "jenis:categorical",
      "dominan:categorical",
    ]);
  });

  test("level tanpa definisi → daftar kosong", () => {
    expect(listMasterColumns("PROVINSI")).toEqual([]);
    expect(listMasterColumns("KECAMATAN")).toEqual([]);
  });

  test("hasil adalah salinan — mutasi hasil tidak mengubah definisi master", () => {
    const columns = listMasterColumns("SLS");
    columns.pop();
    expect(listMasterColumns("SLS")).toHaveLength(7);
  });
});

describe("getMasterChoropleth", () => {
  function fakeRepository(input: { version?: { id: string } | null; areas?: Array<{ code: string; attrs: unknown }> } = {}) {
    const attrCalls: unknown[] = [];
    const repository = {
      findVersion: async () => input.version === undefined ? { id: "version-1" } : input.version,
      listAreaAttrs: async (scope: { versionId: string; level: string; parentCode?: string }) => {
        attrCalls.push(scope);
        return (input.areas ?? []).map((area) => ({ code: area.code, attrs: area.attrs as never }));
      },
    };
    return { repository, attrCalls };
  }

  test("versi tak dikenal → NOT_FOUND 'Versi <code> tidak ditemukan'", async () => {
    const { repository, attrCalls } = fakeRepository({ version: null });

    await expect(
      getMasterChoropleth(repository, { versionCode: "1999.1", level: "DESA", column: "klas" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND", message: "Versi 1999.1 tidak ditemukan" });
    expect(attrCalls).toEqual([]);
  });

  test("kolom tak tersedia untuk level → VALIDATION, Area tidak dibaca", async () => {
    const { repository, attrCalls } = fakeRepository();

    await expect(
      getMasterChoropleth(repository, { versionCode: "2026.1", level: "DESA", column: "luas" }),
    ).rejects.toMatchObject({ code: "VALIDATION", message: "Kolom luas tidak tersedia untuk level DESA" });
    expect(attrCalls).toEqual([]);
  });

  test("kolom numerik → kind numeric, nilai + quantile breaks; null/'' dibuang", async () => {
    const { repository, attrCalls } = fakeRepository({
      areas: [
        { code: "sls-1", attrs: { luas: 12.5, jenis: "P" } },
        { code: "sls-2", attrs: { luas: "30" } },
        { code: "sls-3", attrs: { luas: null } },
        { code: "sls-4", attrs: null },
      ],
    });

    const result = await getMasterChoropleth(repository, {
      versionCode: "2026.1",
      level: "SLS",
      column: "luas",
      parentCode: "650100001",
    });

    expect(result).toEqual({
      kind: "numeric",
      column: "luas",
      values: { "sls-1": 12.5, "sls-2": 30 },
      breaks: [12.5, 12.5, 12.5, 30, 30, 30],
    });
    expect(attrCalls).toEqual([{ versionId: "version-1", level: "SLS", parentCode: "650100001" }]);
  });

  test("kolom kategorik → kind categorical dengan kelas unik terurut", async () => {
    const { repository } = fakeRepository({
      areas: [
        { code: "a", attrs: { klas: "Swadaya" } },
        { code: "b", attrs: { klas: "Swasembada" } },
        { code: "c", attrs: { klas: "Swadaya" } },
        { code: "d", attrs: { klas: "" } },
        { code: "e", attrs: {} },
      ],
    });

    const result = await getMasterChoropleth(repository, { versionCode: "2026.1", level: "DESA", column: "klas" });

    expect(result).toEqual({
      kind: "categorical",
      column: "klas",
      values: { a: "Swadaya", b: "Swasembada", c: "Swadaya" },
      categories: ["Swadaya", "Swasembada"],
    });
  });

  test("kolom numerik tanpa nilai → VALIDATION 'Tidak ada nilai numerik untuk kolom ini'", async () => {
    const { repository } = fakeRepository({ areas: [{ code: "a", attrs: { luas: "-" } }] });

    await expect(
      getMasterChoropleth(repository, { versionCode: "2026.1", level: "SLS", column: "luas" }),
    ).rejects.toMatchObject({ code: "VALIDATION", message: "Tidak ada nilai numerik untuk kolom ini" });
  });
});
