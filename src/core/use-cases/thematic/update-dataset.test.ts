import { describe, expect, test } from "bun:test";
import type { ThematicDatasetMutationRecord, ThematicRepository } from "@/core/repositories/thematic-repository";
import { deleteThematicDataset } from "./delete-dataset";
import { updateThematicDataset } from "./update-dataset";

const existing: ThematicDatasetMutationRecord = {
  id: "dataset-1",
  name: "Lama",
  description: "d1",
  source: "BPS",
  versionId: "v1",
  level: "DESA",
  columns: [{ key: "jumlah", label: "Jumlah", type: "number", unit: "jiwa" }],
  createdById: "user-1",
  createdAt: new Date("2099-01-01"),
};

describe("updateThematicDataset", () => {
  test("dataset tak dikenal → NOT_FOUND", async () => {
    const repository: Pick<ThematicRepository, "findDatasetMutation" | "updateDataset"> = {
      findDatasetMutation: async () => null,
      updateDataset: async () => existing,
    };
    await expect(updateThematicDataset(repository, { id: "x", body: { name: "Baru" } })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  test("menambal label kolom tanpa mengganti key/type", async () => {
    let saved: Parameters<ThematicRepository["updateDataset"]>[1] | undefined;
    const repository: Pick<ThematicRepository, "findDatasetMutation" | "updateDataset"> = {
      findDatasetMutation: async () => existing,
      updateDataset: async (_id, data) => {
        saved = data;
        return { ...existing, ...data, columns: data.columns };
      },
    };

    await updateThematicDataset(repository, {
      id: "dataset-1",
      body: { name: "Baru", columns: [{ key: "jumlah", label: "Jumlah penduduk" }] },
    });

    expect(saved).toMatchObject({
      name: "Baru",
      description: "d1",
      source: "BPS",
      columns: [{ key: "jumlah", label: "Jumlah penduduk", type: "number", unit: "jiwa" }],
    });
  });

  test("null description/source mengosongkan nilai lama", async () => {
    let saved: Parameters<ThematicRepository["updateDataset"]>[1] | undefined;
    const repository: Pick<ThematicRepository, "findDatasetMutation" | "updateDataset"> = {
      findDatasetMutation: async () => existing,
      updateDataset: async (_id, data) => {
        saved = data;
        return { ...existing, ...data, columns: data.columns };
      },
    };

    await updateThematicDataset(repository, { id: "dataset-1", body: { description: null, source: null } });

    expect(saved).toMatchObject({ name: "Lama", description: null, source: null });
  });
});

describe("deleteThematicDataset", () => {
  test("dataset tak dikenal → NOT_FOUND, tidak menghapus", async () => {
    let deleted = false;
    const repository: Pick<ThematicRepository, "findDatasetMutation" | "deleteDataset"> = {
      findDatasetMutation: async () => null,
      deleteDataset: async () => {
        deleted = true;
      },
    };
    await expect(deleteThematicDataset(repository, "x")).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(deleted).toBe(false);
  });

  test("menghapus dataset yang ada", async () => {
    let deletedId = "";
    const repository: Pick<ThematicRepository, "findDatasetMutation" | "deleteDataset"> = {
      findDatasetMutation: async () => existing,
      deleteDataset: async (id) => {
        deletedId = id;
      },
    };
    await expect(deleteThematicDataset(repository, "dataset-1")).resolves.toEqual({ ok: true });
    expect(deletedId).toBe("dataset-1");
  });
});
