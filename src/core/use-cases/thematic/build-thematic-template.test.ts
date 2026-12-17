import { describe, expect, test } from "bun:test";
import { buildThematicTemplate, TEMPLATE_MAX_ROWS } from "./build-thematic-template";

function fakeRepository(input: { version?: { id: string } | null; areas?: Array<{ code: string; name: string }> }) {
  const areaCalls: unknown[] = [];
  const repository = {
    findVersion: async () => (input.version === undefined ? { id: "version-1" } : input.version),
    listTemplateAreas: async (scope: { versionId: string; level: string; parentCode?: string }) => {
      areaCalls.push(scope);
      return input.areas ?? [];
    },
  };
  return { repository, areaCalls };
}

describe("buildThematicTemplate", () => {
  test("versi tak dikenal → NOT_FOUND 'Versi <code> tidak ditemukan'", async () => {
    const { repository, areaCalls } = fakeRepository({ version: null });

    await expect(
      buildThematicTemplate(repository, { versionCode: "1999.1", level: "DESA" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND", message: "Versi 1999.1 tidak ditemukan" });
    expect(areaCalls).toEqual([]);
  });

  test("baris = kode + nama wilayah (urutan repository, kode naik) dengan indikator kosong", async () => {
    const { repository, areaCalls } = fakeRepository({
      areas: [
        { code: "6501001", name: "Desa A" },
        { code: "6501002", name: "Desa B" },
      ],
    });

    const result = await buildThematicTemplate(repository, { versionCode: "2026.1", level: "DESA" });

    expect(result).toEqual({
      filename: "template-tematik-desa.xlsx",
      rows: [
        { kode: "6501001", nama_wilayah: "Desa A", indikator_1: null },
        { kode: "6501002", nama_wilayah: "Desa B", indikator_1: null },
      ],
    });
    expect(areaCalls).toEqual([{ versionId: "version-1", level: "DESA" }]);
  });

  test("nama file memakai level lower-case dan parent; parent diteruskan sebagai parentCode", async () => {
    const { repository, areaCalls } = fakeRepository({ areas: [{ code: "650100001", name: "SLS 1" }] });

    const result = await buildThematicTemplate(repository, {
      versionCode: "2026.1",
      level: "SUB_SLS",
      parentCode: "6501000",
    });

    expect(result.filename).toBe("template-tematik-sub_sls-6501000.xlsx");
    expect(areaCalls[0]).toEqual({ versionId: "version-1", level: "SUB_SLS", parentCode: "6501000" });
  });

  test("tanpa wilayah yang cocok → VALIDATION, bukan unduhan kosong", async () => {
    const { repository } = fakeRepository({ areas: [] });

    await expect(
      buildThematicTemplate(repository, { versionCode: "2026.1", level: "DESA", parentCode: "0000" }),
    ).rejects.toMatchObject({
      code: "VALIDATION",
      message: "Tidak ada wilayah yang cocok dengan versi/level/cakupan ini",
    });
  });

  test(`lebih dari ${TEMPLATE_MAX_ROWS} baris → VALIDATION 'Cakupan terlalu besar'`, async () => {
    const tooMany = TEMPLATE_MAX_ROWS + 1;
    const { repository } = fakeRepository({
      areas: Array.from({ length: tooMany }, (_, index) => ({ code: `${index}`, name: `Wilayah ${index}` })),
    });

    await expect(
      buildThematicTemplate(repository, { versionCode: "2026.1", level: "DESA" }),
    ).rejects.toMatchObject({
      code: "VALIDATION",
      message: `Cakupan terlalu besar (${tooMany} baris) — persempit dengan parameter 'parent'`,
    });
  });

  test("tepat batas baris masih diizinkan", async () => {
    const { repository } = fakeRepository({
      areas: Array.from({ length: TEMPLATE_MAX_ROWS }, (_, index) => ({ code: `${index}`, name: `Wilayah ${index}` })),
    });

    const result = await buildThematicTemplate(repository, { versionCode: "2026.1", level: "DESA" });

    expect(result.rows).toHaveLength(TEMPLATE_MAX_ROWS);
  });
});
