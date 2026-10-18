import { createHash } from "node:crypto";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { findUnique } = vi.hoisted(() => ({ findUnique: vi.fn() }));

vi.mock("@/lib/prisma", () => ({ prisma: { apiClient: { findUnique } } }));

import { requireApiClient } from "./require-api-client";

describe("requireApiClient", () => {
  beforeEach(() => vi.resetAllMocks());

  test("menolak request tanpa API key", async () => {
    await expect(requireApiClient(new Request("https://sigura.local/api/external/v1/gis/areas"))).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  test("menolak API key duplikat", async () => {
    const request = new Request("https://sigura.local/api/external/v1/gis/areas", {
      headers: { "X-API-Key": "first, second" },
    });

    await expect(requireApiClient(request)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(findUnique).not.toHaveBeenCalled();
  });

  test("menolak client API yang tidak aktif", async () => {
    findUnique.mockResolvedValue({ id: "client-1", name: "Mitra", isActive: false });

    await expect(
      requireApiClient(new Request("https://sigura.local/api/external/v1/gis/areas", { headers: { "X-API-Key": "secret" } })),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  test("mengembalikan client aktif berdasarkan hash SHA-256", async () => {
    findUnique.mockResolvedValue({ id: "client-1", name: "Mitra", isActive: true });

    await expect(
      requireApiClient(new Request("https://sigura.local/api/external/v1/gis/areas", { headers: { "X-API-Key": "secret" } })),
    ).resolves.toEqual({ id: "client-1", name: "Mitra" });

    expect(findUnique).toHaveBeenCalledWith({
      where: { keyHash: createHash("sha256").update("secret").digest("hex") },
      select: { id: true, name: true, isActive: true },
    });
  });
});
