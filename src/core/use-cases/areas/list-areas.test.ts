import { describe, expect, test } from "bun:test";
import { AppError } from "@/core/errors/app-error";
import type { AreaRepository } from "@/core/repositories/area-repository";
import { listAreas } from "./list-areas";
import { listActiveAreaSnapshot } from "./list-active-snapshot";

function repository(version: { id: string; status: string } | null): AreaRepository {
  return {
    findVersion: async () => version,
    findActiveVersion: async () => null,
    list: async () => [],
    listOperational: async () => [],
    listPage: async () => ({ rows: [], total: 0 }),
    levelsByCode: async () => [],
    geojson: async () => ({ type: "FeatureCollection", features: [] }),
  };
}

describe("area reads", () => {
  test("missing WilkerstatVersion is not found", async () => {
    await expect(listAreas(repository(null), { version: "2099.1", level: "DESA" })).rejects.toMatchObject<AppError>({
      code: "NOT_FOUND",
    });
  });

  test("active snapshot is empty when no version is ACTIVE", async () => {
    await expect(listActiveAreaSnapshot(repository(null))).resolves.toEqual({ versionCode: null, areas: [] });
  });
});