import { describe, expect, test } from "bun:test";
import type { ThematicCommitMapping, ThematicDryRunState } from "@/core/entities/thematic";
import type {
  ThematicDatasetMutationRecord,
  ThematicImportStore,
  ThematicRepository,
  ThematicRowWrite,
} from "@/core/repositories/thematic-repository";
import { commitThematicImport } from "./commit-import";

type Repository = Pick<
  ThematicRepository,
  "listAreaCodes" | "findDatasetMutation" | "listRowData" | "createDatasetWithRows" | "replaceRows"
>;

const mapping: ThematicCommitMapping = {
  name: "Penduduk",
  joinColumn: "kode",
  level: "DESA",
  columns: [{ key: "jumlah", label: "Jumlah", type: "number" }],
};

const state: ThematicDryRunState = {
  versionId: "v1",
  versionCode: "2099.1",
  rows: [
    { kode: "6501001", jumlah: 10 },
    { kode: "6501001", jumlah: 11 },
    { kode: "9999999", jumlah: 1 },
  ],
  columns: [],
};

function memoryStore(seed?: Record<string, ThematicDryRunState>): ThematicImportStore {
  const snapshot = new Map(Object.entries(seed ?? {}));
  return {
    save: (id, value) => snapshot.set(id, value),
    get: (id) => snapshot.get(id),
    delete: (id) => snapshot.delete(id),
  };
}

function repository(input: {
  codes?: string[];
  target?: ThematicDatasetMutationRecord | null;
  existingRows?: Array<{ areaCode: string; data: Record<string, unknown> }>;
} = {}) {
  const created: ThematicRowWrite[][] = [];
  const replaced: ThematicRowWrite[][] = [];
  const repo: Repository = {
    listAreaCodes: async () => input.codes ?? ["6501001"],
    findDatasetMutation: async () => input.target ?? null,
    listRowData: async () => (input.existingRows ?? []).map((row) => ({ areaCode: row.areaCode, data: row.data })),
    createDatasetWithRows: async ({ rows }) => {
      created.push(rows);
      return { id: "dataset-new" };
    },
    replaceRows: async ({ rows }) => {
      replaced.push(rows);
    },
  };
  return { repo, created, replaced };
}

describe("commitThematicImport", () => {
  test("import kedaluwarsa → NOT_FOUND", async () => {
    await expect(
      commitThematicImport(repository().repo, memoryStore(), { importId: "missing", mapping, createdById: "user-1" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  test("level tidak valid → VALIDATION", async () => {
    await expect(
      commitThematicImport(repository().repo, memoryStore({ "imp-1": state }), {
        importId: "imp-1",
        mapping: { ...mapping, level: "kampung" },
        createdById: "user-1",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION", message: "Level tidak valid: kampung" });
  });

  test("mode new: baris terakhir menang, unmatched dilaporkan, state dihapus", async () => {
    const store = memoryStore({ "imp-1": state });
    const { repo, created } = repository({ codes: ["6501001"] });

    const result = await commitThematicImport(repo, store, { importId: "imp-1", mapping, createdById: "admin-1" });

    expect(result).toEqual({
      datasetId: "dataset-new",
      rowCount: 1,
      unmatchedCodes: ["9999999"],
      duplicateCodes: ["6501001"],
      mode: "new",
    });
    expect(created[0]).toEqual([{ areaCode: "6501001", data: { jumlah: 11 } }]);
    expect(store.get("imp-1")).toBeUndefined();
  });

  test("mode append: merge ke data lama", async () => {
    const store = memoryStore({ "imp-1": state });
    const target: ThematicDatasetMutationRecord = {
      id: "dataset-old",
      name: "Lama",
      description: null,
      source: null,
      versionId: "v1",
      level: "DESA",
      columns: [{ key: "jumlah", label: "Jumlah", type: "number" }, { key: "ket", label: "Ket", type: "string" }],
      createdById: "user-0",
      createdAt: new Date("2099-01-01"),
    };
    const { repo, replaced } = repository({
      codes: ["6501001"],
      target,
      existingRows: [{ areaCode: "6501001", data: { jumlah: 1, ket: "lama" } }],
    });

    const result = await commitThematicImport(repo, store, {
      importId: "imp-1",
      mapping: { ...mapping, mode: "append", targetDatasetId: "dataset-old" },
      createdById: "admin-1",
    });

    expect(result.mode).toBe("append");
    expect(result.datasetId).toBe("dataset-old");
    expect(replaced[0]).toEqual([{ areaCode: "6501001", data: { jumlah: 11, ket: "lama" } }]);
  });
});
