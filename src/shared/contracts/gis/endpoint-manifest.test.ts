import { describe, expect, it } from "bun:test";
import { fail } from "../../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";
import {
  GIS_ENDPOINTS,
  parseAreaPageQuery,
  parseThematicDatasetChoroplethQuery,
  parseThematicDatasetId,
  parseThematicDatasetRowsQuery,
  parseThematicDatasetsQuery,
  parseThematicMasterChoroplethQuery,
  parseThematicMasterColumnsQuery,
  parseThematicTemplateQuery,
  toSearchParams,
  wilkerstatMasterBatchesPath,
  wilkerstatMasterPath,
  wilkerstatSourceFilePath,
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
  fail("expected VALIDATION AppError");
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
    expect(GIS_ENDPOINTS.thematicTemplate).toBe("/api/gis/thematic/template");
    expect(GIS_ENDPOINTS.thematicMasterColumns).toBe("/api/gis/thematic/master/columns");
    expect(GIS_ENDPOINTS.thematicMasterChoropleth).toBe("/api/gis/thematic/master/choropleth");
    expect(GIS_ENDPOINTS.thematicImport).toBe("/api/gis/thematic/import");
    expect(GIS_ENDPOINTS.versions).toBe("/api/gis/versions");
    expect(GIS_ENDPOINTS.wilkerstatVersions).toBe("/api/gis/wilkerstat/versions");
  });
});

describe("path impor master Wilkerstat", () => {
  it("membangun path master, batches, dan unduhan file sumber", () => {
    expect(wilkerstatMasterPath("2098.1", "mbs-bs2020")).toBe(
      "/api/gis/wilkerstat/versions/2098.1/masters/mbs-bs2020",
    );
    expect(wilkerstatMasterBatchesPath("2098.1", "mfd")).toBe(
      "/api/gis/wilkerstat/versions/2098.1/masters/mfd/batches",
    );
    expect(wilkerstatSourceFilePath("batch-1", "file-1")).toBe("/api/gis/wilkerstat/batches/batch-1/files/file-1");
  });
});

function expectValidationMessage(run: () => unknown, message: string) {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: "VALIDATION", message });
    return;
  }
  fail("expected VALIDATION AppError");
}

describe("parser query baca tematik (nilai mentah seperti @Query Nest)", () => {
  const parse = (search: string) => new URLSearchParams(search);

  it("parseThematicTemplateQuery: version wajib, level wajib, parent opsional", () => {
    expect(parseThematicTemplateQuery(parse("version=2026.1&level=DESA&parent=6501"))).toEqual({
      versionCode: "2026.1",
      level: "DESA",
      parentCode: "6501",
    });
    expect(parseThematicTemplateQuery(parse("version=2026.1&level=SLS&parent="))).toEqual({
      versionCode: "2026.1",
      level: "SLS",
      parentCode: undefined,
    });
    expectValidationMessage(() => parseThematicTemplateQuery(parse("level=DESA")), "Query param 'version' wajib diisi");
    expectValidationMessage(() => parseThematicTemplateQuery(parse("version=&level=DESA")), "Query param 'version' wajib diisi");
    expectValidationMessage(() => parseThematicTemplateQuery(parse("version=2026.1")), "Level tidak valid: undefined");
    expectValidationMessage(() => parseThematicTemplateQuery(parse("version=2026.1&level=kampung")), "Level tidak valid: kampung");
  });

  it("tanpa trim — ' DESA ' bukan level valid dan ' 2026.1 ' tetap kode versi yang dicari", () => {
    expectValidationMessage(
      () => parseThematicTemplateQuery(parse("version=2026.1&level=%20DESA%20")),
      "Level tidak valid:  DESA ",
    );
    expect(parseThematicTemplateQuery(parse("version=%202026.1%20&level=DESA")).versionCode).toBe(" 2026.1 ");
  });

  it("urutan cek master choropleth mengikuti Nest: version → level → column", () => {
    expectValidationMessage(() => parseThematicMasterChoroplethQuery(parse("level=DESA&column=klas")), "Query param 'version' wajib diisi");
    expectValidationMessage(
      () => parseThematicMasterChoroplethQuery(parse("version=2026.1&column=klas")),
      "Level tidak valid: undefined",
    );
    expectValidationMessage(
      () => parseThematicMasterChoroplethQuery(parse("version=2026.1&level=DESA")),
      "Query param 'column' wajib diisi",
    );
    expect(parseThematicMasterChoroplethQuery(parse("version=2026.1&level=DESA&column=klas&parent=6501000"))).toEqual({
      versionCode: "2026.1",
      level: "DESA",
      column: "klas",
      parentCode: "6501000",
    });
  });

  it("parseThematicMasterColumnsQuery: level wajib dan harus AreaLevel", () => {
    expect(parseThematicMasterColumnsQuery(parse("level=SLS"))).toEqual({ level: "SLS" });
    expectValidationMessage(() => parseThematicMasterColumnsQuery(parse("")), "Level tidak valid: undefined");
    expectValidationMessage(() => parseThematicMasterColumnsQuery(parse("level=65")), "Level tidak valid: 65");
  });

  it("parseThematicDatasetChoroplethQuery: column wajib (diperiksa sebelum dataset dicari)", () => {
    expect(parseThematicDatasetChoroplethQuery(parse("column=luas"))).toEqual({ column: "luas" });
    expectValidationMessage(() => parseThematicDatasetChoroplethQuery(parse("")), "Query param 'column' wajib diisi");
  });

  it("parseThematicDatasetRowsQuery: parent opsional", () => {
    expect(parseThematicDatasetRowsQuery(parse(""))).toEqual({ parentCode: undefined });
    expect(parseThematicDatasetRowsQuery(parse("parent=650100"))).toEqual({ parentCode: "650100" });
  });

  it("menolak parent yang bisa memecah Content-Disposition", () => {
    expectValidationMessage(
      () => parseThematicTemplateQuery(parse("version=2026.1&level=DESA&parent=6501%22%0d%0a")),
      "Query param 'parent' tidak valid",
    );
    expectValidationMessage(
      () => parseThematicDatasetRowsQuery(parse("parent=6501;filename=x")),
      "Query param 'parent' tidak valid",
    );
  });

  it("menolak nilai berulang (Nest membacanya sebagai array) dan membatasi tiap nilai 100 karakter", () => {
    for (const search of [
      "version=2026.1&version=2026.2&level=DESA",
      "version=2026.1&level=DESA&level=SLS",
      "version=2026.1&level=DESA&parent=6501&parent=6502",
    ]) {
      expectValidationMessage(() => parseThematicTemplateQuery(parse(search)), expect.stringContaining("hanya boleh dikirim sekali"));
    }
    const long = "x".repeat(101);
    expectValidationMessage(
      () => parseThematicTemplateQuery(parse(`version=${long}&level=DESA`)),
      "Query param 'version' maksimal 100 karakter",
    );
    expect(parseThematicTemplateQuery(parse(`version=${"x".repeat(100)}&level=DESA`)).versionCode).toHaveLength(100);
  });

  it("parseThematicDatasetId: id wajib dan dibatasi 100 karakter, 404 seperti Nest", () => {
    expect(parseThematicDatasetId("dataset-1")).toBe("dataset-1");
    for (const id of [undefined, "", "x".repeat(101)]) {
      try {
        parseThematicDatasetId(id);
      } catch (error) {
        expect(error).toMatchObject({ code: "NOT_FOUND", message: "Dataset tidak ditemukan" });
        continue;
      }
      fail("expected NOT_FOUND AppError");
    }
  });
});
