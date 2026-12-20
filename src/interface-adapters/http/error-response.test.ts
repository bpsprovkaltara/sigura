import { describe, expect, test } from "bun:test";
import { AppError } from "@/core/errors/app-error";
import { toErrorResponse } from "./error-response";

describe("toErrorResponse", () => {
  test.each([
    ["VALIDATION", 400],
    ["UNAUTHORIZED", 401],
    ["FORBIDDEN", 403],
    ["NOT_FOUND", 404],
    ["CONFLICT", 409],
    ["PAYLOAD_TOO_LARGE", 413],
  ] as const)("memetakan %s ke HTTP %i", async (code, status) => {
    const response = toErrorResponse(new AppError(code, "pesan aman"));

    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toEqual({ error: code, message: "pesan aman" });
  });

  test("meredaksi detail error internal dan error tak dikenal", async () => {
    const internal = toErrorResponse(new AppError("INTERNAL", "password postgres bocor"));
    const unknown = toErrorResponse(new Error("select * from secret"));

    expect(internal.status).toBe(500);
    await expect(internal.json()).resolves.toEqual({ error: "INTERNAL", message: "Terjadi kesalahan internal" });
    expect(unknown.status).toBe(500);
    await expect(unknown.json()).resolves.toEqual({ error: "INTERNAL", message: "Terjadi kesalahan internal" });
  });
});
