import { describe, expect, test } from "bun:test";
import { AppError } from "@/core/errors/app-error";
import { parseVersionCode, previousVersionCode, semesterColumnSuffix } from "./version-code";

describe("Wilkerstat version code", () => {
  test("normalizes dot and underscore semester forms", () => {
    expect(parseVersionCode("2025.2")).toEqual({ code: "2025.2", year: 2025, semester: 2 });
    expect(parseVersionCode(" 2025_1 ")).toEqual({ code: "2025.1", year: 2025, semester: 1 });
  });

  test("rejects a version outside YYYY.S or YYYY_S", () => {
    expect(() => parseVersionCode("2025.3")).toThrow(AppError);
    expect(() => parseVersionCode("2025.3")).toThrow("Kode versi");
  });

  test("derives the hierarchy suffix and previous semester", () => {
    expect(semesterColumnSuffix(parseVersionCode("2025.2"))).toBe("25_2");
    expect(previousVersionCode(parseVersionCode("2025.1"))).toEqual({
      code: "2024.2",
      year: 2024,
      semester: 2,
    });
  });
});
