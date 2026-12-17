import { describe, expect, test } from "bun:test";
import type { AreaLevel } from "@/core/entities/area";
import type { ThematicDatasetRecord, ThematicRepository } from "@/core/repositories/thematic-repository";
import { listDatasets } from "./list-datasets";

function fakeRepository() {
  const calls: Array<{ versionCode?: string; level?: AreaLevel }> = [];
  const repository: Pick<ThematicRepository, "listDatasets"> = {
    async listDatasets(filters) {
      calls.push(filters);
      return [] as ThematicDatasetRecord[];
    },
  };
  return { repository, calls };
}

describe("listDatasets", () => {
  test("no filters", async () => {
    const { repository, calls } = fakeRepository();
    await listDatasets(repository, {});
    expect(calls).toEqual([{ versionCode: undefined, level: undefined }]);
  });

  test("version filter passed through", async () => {
    const { repository, calls } = fakeRepository();
    await listDatasets(repository, { versionCode: "2025.1" });
    expect(calls[0]?.versionCode).toBe("2025.1");
    expect(calls[0]?.level).toBeUndefined();
  });

  test("a level that is not an AreaLevel is not sent as a level filter", async () => {
    const { repository, calls } = fakeRepository();
    await listDatasets(repository, { versionCode: "2025.1", level: "kampung" });
    expect(calls[0]?.versionCode).toBe("2025.1");
    expect(calls[0]?.level).toBeUndefined();
  });

  test("a valid level is sent", async () => {
    const { repository, calls } = fakeRepository();
    await listDatasets(repository, { level: "DESA" });
    expect(calls[0]?.level).toBe("DESA");
    expect(calls[0]?.versionCode).toBeUndefined();
  });
});
