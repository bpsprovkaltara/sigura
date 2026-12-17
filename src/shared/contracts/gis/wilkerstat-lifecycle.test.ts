import { describe, expect, it } from "bun:test";
import { fail } from "../../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";
import { GIS_ENDPOINTS } from "./endpoint-manifest";
import { parseCreateVersionBody } from "./wilkerstat-lifecycle";

function expectValidation(run: () => unknown, message?: string) {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: "VALIDATION", ...(message ? { message } : {}) });
    return;
  }
  fail("expected VALIDATION AppError");
}

describe("parseCreateVersionBody", () => {
  const message = 'code harus berformat "TAHUN.SEMESTER", mis. "2025.2"';

  it("menerima YYYY.S dan YYYY_S seperti Nest CreateVersionDto", () => {
    expect(parseCreateVersionBody({ code: "2025.2" })).toBe("2025.2");
    expect(parseCreateVersionBody({ code: "2025_2" })).toBe("2025_2");
  });

  it("menolak semester di luar 1–2, spasi, dan tipe selain string", () => {
    expectValidation(() => parseCreateVersionBody({ code: "2025.3" }), message);
    expectValidation(() => parseCreateVersionBody({ code: " 2025.2 " }), message);
    expectValidation(() => parseCreateVersionBody({ code: 2025.2 }), message);
    expectValidation(() => parseCreateVersionBody({}), message);
    expectValidation(() => parseCreateVersionBody(null), "Body JSON tidak valid");
  });
});

describe("GIS_ENDPOINTS lifecycle Wilkerstat", () => {
  it("memuat path daftar versi dan mutasi admin", () => {
    expect(GIS_ENDPOINTS.versions).toBe("/api/gis/versions");
    expect(GIS_ENDPOINTS.wilkerstatVersions).toBe("/api/gis/wilkerstat/versions");
  });
});
