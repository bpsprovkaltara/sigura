import { describe, expect, test } from "bun:test";
import { AppError } from "./app-error";

describe("AppError", () => {
  test("menyimpan kode dan detail domain", () => {
    const error = new AppError("VALIDATION", "Kode wilayah tidak valid", { field: "code" });

    expect(error).toBeInstanceOf(Error);
    expect(error.code).toBe("VALIDATION");
    expect(error.details).toEqual({ field: "code" });
  });
});
