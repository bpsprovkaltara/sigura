import { describe, expect, test } from "bun:test";
import { submissionsToCsv, submissionsToGeoJson } from "./export";
import type { SubmissionRow } from "@/core/entities/submission";

// F5 hardening — field jawaban ber-key sama dengan kolom meta (mis. "status")
// dulu menimpa metadata submission di CSV/GeoJSON (dan mewarnai marker peta
// admin abu-abu karena PetaSubmission.tsx baca `properties.status`). Sekarang
// meta menang dan jawaban yang bentrok di-emit ulang sebagai `<key>_jawaban`.
function makeRow(overrides: Partial<SubmissionRow> = {}): SubmissionRow {
  return {
    id: "sub_1",
    data: { status: "ACTIVE" },
    status: "PENDING",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    areaCode: "65.71.001",
    latitude: 3.3,
    longitude: 117.0,
    formVersion: 1,
    formName: "Form Uji",
    ...overrides,
  };
}

describe("submissionsToGeoJson — key jawaban bentrok dengan meta", () => {
  test("meta menang, jawaban selamat sebagai status_jawaban", () => {
    const geojson = submissionsToGeoJson([makeRow()]);
    const props = geojson.features[0].properties;
    expect(props.status).toBe("PENDING");
    expect(props.status_jawaban).toBe("ACTIVE");
  });
});

describe("submissionsToCsv — key jawaban bentrok dengan meta", () => {
  test("header tanpa kolom dobel, memuat status_jawaban", () => {
    const csv = submissionsToCsv([makeRow()]);
    const header = csv.split("\n")[0].split(",");
    const statusCount = header.filter((c) => c === "status").length;
    expect(statusCount).toBe(1);
    expect(header).toContain("status_jawaban");
  });
});

describe("regresi — tanpa key bentrok, output sama seperti sebelum perubahan", () => {
  const row = makeRow({ data: { catatan: "toko kelontong" } });

  test("header CSV tidak dapat suffix liar", () => {
    const csv = submissionsToCsv([row]);
    const header = csv.split("\n")[0].split(",");
    expect(header).toEqual([
      "id",
      "form",
      "version",
      "status",
      "createdAt",
      "latitude",
      "longitude",
      "areaCode",
      "catatan",
    ]);
  });

  test("properties GeoJSON tidak dapat suffix liar", () => {
    const geojson = submissionsToGeoJson([row]);
    expect(geojson.features[0].properties).toEqual({
      id: "sub_1",
      form: "Form Uji",
      version: 1,
      status: "PENDING",
      createdAt: "2026-01-01T00:00:00.000Z",
      areaCode: "65.71.001",
      catatan: "toko kelontong",
    });
  });
});
