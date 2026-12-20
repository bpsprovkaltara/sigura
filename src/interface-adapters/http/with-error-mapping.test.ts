import { describe, expect, test } from "bun:test";
import { AppError } from "@/core/errors/app-error";
import { withErrorMapping } from "./with-error-mapping";

describe("withErrorMapping", () => {
  test("meneruskan response sukses tanpa perubahan", async () => {
    const operation = withErrorMapping(async () => Response.json({ id: "area-1" }));

    const response = await operation(new Request("https://sigura.local/api/gis/areas"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ id: "area-1" });
  });

  test("memetakan AppError yang dilempar operasi", async () => {
    const operation = withErrorMapping(async () => {
      throw new AppError("FORBIDDEN", "Role tidak diizinkan");
    });

    const response = await operation(new Request("https://sigura.local/api/gis/areas"));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: "FORBIDDEN", message: "Role tidak diizinkan" });
  });

  test("meneruskan konteks rute dinamis ({ params }) ke operasi", async () => {
    const operation = withErrorMapping(async (request, { params }: { params: Promise<{ id: string }> }) => {
      const { id } = await params;
      return Response.json({ id, search: new URL(request.url).search });
    });

    const response = await operation(new Request("https://sigura.local/api/gis/thematic/datasets/d1/rows?parent=6501"), {
      params: Promise.resolve({ id: "d1" }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ id: "d1", search: "?parent=6501" });
  });

  test("memetakan AppError dari operasi berkonteks ke status + envelope", async () => {
    const operation = withErrorMapping(async (_request, { params }: { params: Promise<{ id: string }> }) => {
      await params;
      throw new AppError("NOT_FOUND", "Dataset tidak ditemukan");
    });

    const response = await operation(new Request("https://sigura.local/api/gis/thematic/datasets/d1/rows"), {
      params: Promise.resolve({ id: "d1" }),
    });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: "NOT_FOUND", message: "Dataset tidak ditemukan" });
  });
});
