import { describe, expect, test } from "bun:test";
import type { SubmissionGeometryRepository } from "@/core/repositories/submission-geometry-repository";
import { detectArea } from "./detect-area";

function repository(
  version: { id: string; code: string } | null,
  hit: { code: string; name: string } | null = null,
): SubmissionGeometryRepository & { containingCalls: Array<{ versionId: string; latitude: number; longitude: number }> } {
  const containingCalls: Array<{ versionId: string; latitude: number; longitude: number }> = [];
  return {
    containingCalls,
    findActiveVersion: async () => version,
    findContainingSls: async (versionId, latitude, longitude) => {
      containingCalls.push({ versionId, latitude, longitude });
      return hit;
    },
    writeSubmissionPoint: async () => undefined,
    writeAttachmentPoint: async () => undefined,
  };
}

describe("detectArea", () => {
  test("returns null without querying polygons when no version is ACTIVE", async () => {
    const repo = repository(null);
    await expect(detectArea(repo, 2.8, 117.5)).resolves.toBeNull();
    expect(repo.containingCalls).toEqual([]);
  });

  test("returns null when the point is outside every SLS polygon", async () => {
    const repo = repository({ id: "ver-1", code: "2094.2" }, null);
    await expect(detectArea(repo, 0, 0)).resolves.toBeNull();
    expect(repo.containingCalls).toEqual([{ versionId: "ver-1", latitude: 0, longitude: 0 }]);
  });

  test("pins the hit to the ACTIVE version code", async () => {
    const repo = repository({ id: "ver-1", code: "2094.2" }, { code: "6501010001", name: "SLS A" });
    await expect(detectArea(repo, 2.8, 117.5)).resolves.toEqual({
      areaCode: "6501010001",
      areaName: "SLS A",
      versionCode: "2094.2",
    });
  });
});
