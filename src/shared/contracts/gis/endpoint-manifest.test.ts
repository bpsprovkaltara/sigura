import { describe, expect, it } from "vitest";
import { AppError } from "@/core/errors/app-error";
import {
  GIS_ENDPOINTS,
  parseAreaPageQuery,
  parseThematicDatasetsQuery,
  toSearchParams,
} from "./endpoint-manifest";

function parsePage(record: Record<string, string | undefined>) {
  return parseAreaPageQuery(toSearchParams(record));
}

function parseDatasets(record: Record<string, string | undefined>) {
  return parseThematicDatasetsQuery(toSearchParams(record));
}

function expectValidation(run: () => unknown) {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: "VALIDATION" });
    return;
  }
  expect.fail("expected VALIDATION AppError");
}

describe("parseAreaPageQuery", () => {
  it("rejects q longer than 100 characters", () => {
    expectValidation(() => parsePage({ version: "2026.1", q: "x".repeat(101) }));
  });

  it("rejects page=0 and page=abc", () => {
    expectValidation(() => parsePage({ version: "2026.1", page: "0" }));
    expectValidation(() => parsePage({ version: "2026.1", page: "abc" }));
  });

  it("parses page=2&pageSize=50", () => {
    expect(parsePage({ version: "2026.1", page: "2", pageSize: "50" })).toMatchObject({
      page: 2,
      pageSize: 50,
    });
  });

  it("caps pageSize at 200", () => {
    expect(parsePage({ version: "2026.1", pageSize: "999" }).pageSize).toBe(200);
  });
});

describe("parseThematicDatasetsQuery", () => {
  it("no params → no filter", () => {
    expect(parseDatasets({})).toEqual({ versionCode: undefined, level: undefined });
  });

  it("parses version and level", () => {
    expect(parseDatasets({ version: "2026.1", level: "DESA" })).toEqual({
      versionCode: "2026.1",
      level: "DESA",
    });
  });

  it("drops empty values without normalizing the Nest filters", () => {
    expect(parseDatasets({ version: "", level: "" })).toEqual({
      versionCode: undefined,
      level: undefined,
    });
    expect(parseDatasets({ version: " 2026.1 ", level: " DESA " })).toEqual({
      versionCode: " 2026.1 ",
      level: " DESA ",
    });
  });

  it.each(["version", "level"])("bounds each %s value to 100 characters", (key) => {
    const value = "x".repeat(100);
    expect(parseDatasets({ [key]: value })).toHaveProperty(key === "version" ? "versionCode" : key, value);
    expectValidation(() => parseDatasets({ [key]: `${value}x` }));
  });

  it("rejects repeated version values instead of picking one silently", () => {
    expectValidation(() => parseThematicDatasetsQuery(new URLSearchParams("version=2026.1&version=2026.2")));
  });

  it("exposes the moved endpoint path next to the area endpoints", () => {
    expect(GIS_ENDPOINTS.thematicDatasets).toBe("/api/gis/thematic/datasets");
  });
});
