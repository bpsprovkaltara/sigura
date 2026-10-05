import { describe, expect, test } from "vitest";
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
});
