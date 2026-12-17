import { describe, expect, test } from "bun:test";
import type { ThematicDryRunState } from "@/core/entities/thematic";
import type { ThematicImportStore, ThematicRepository } from "@/core/repositories/thematic-repository";
import { dryRunThematicImport } from "./dry-run-import";

type Repository = Pick<ThematicRepository, "findVersion" | "listAreaCodes">;

function memoryStore(): ThematicImportStore & { snapshot: Map<string, ThematicDryRunState> } {
  const snapshot = new Map<string, ThematicDryRunState>();
  return {
    snapshot,
    save: (id, state) => snapshot.set(id, state),
    get: (id) => snapshot.get(id),
    delete: (id) => snapshot.delete(id),
  };
}

function repository(input: { versionId?: string | null; codes?: string[] } = {}): Repository {
  return {
    findVersion: async (code) => (input.versionId === null ? null : { id: input.versionId ?? `id-${code}` }),
    listAreaCodes: async () => input.codes ?? [],
  };
}

describe("dryRunThematicImport", () => {
  test("version kosong → VALIDATION", async () => {
    await expect(dryRunThematicImport(repository(), memoryStore(), { versionCode: "", rows: [{ kode: "1" }] })).rejects.toMatchObject({
      code: "VALIDATION",
      message: "Field 'version' (kode versi) wajib diisi",
    });
  });

  test("versi tidak ada → NOT_FOUND", async () => {
    await expect(
      dryRunThematicImport(repository({ versionId: null }), memoryStore(), { versionCode: "2099.1", rows: [{ kode: "1" }] }),
    ).rejects.toMatchObject({ code: "NOT_FOUND", message: "Versi 2099.1 tidak ditemukan" });
  });

  test("menebak kolom join dari kode yang cocok dan menyimpan state", async () => {
    const store = memoryStore();
    const result = await dryRunThematicImport(repository({ versionId: "v1", codes: ["6501001", "6501002"] }), store, {
      versionCode: "2099.1",
      rows: [
        { kode: "6501001", jumlah: 10 },
        { kode: "6501002", jumlah: 20 },
        { kode: "9999999", jumlah: 1 },
      ],
    });

    expect(result.suggestedJoinColumn).toBe("kode");
    expect(result.rowCount).toBe(3);
    expect(result.unmatchedCodes).toEqual(["9999999"]);
    expect(result.columns.find((column) => column.key === "jumlah")?.type).toBe("number");
    expect(store.get(result.importId)?.versionId).toBe("v1");
  });

  test("merakit kode gabungan bila match kolom lengkap lemah", async () => {
    const result = await dryRunThematicImport(repository({ codes: ["6501010001"] }), memoryStore(), {
      versionCode: "2099.1",
      rows: [{ kdkab: "1", kdkec: "010", kddesa: "001", jumlah: 5 }],
    });

    expect(result.suggestedJoinColumn).toBe("_kode_gabungan");
    expect(result.preview[0]?._kode_gabungan).toBe("6501010001");
  });
});
