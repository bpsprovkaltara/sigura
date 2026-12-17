import * as XLSX from "xlsx";
import { describe, expect, test } from "bun:test";
import { renderTemplateWorkbook, TEMPLATE_CONTENT_TYPE, TEMPLATE_SHEET_NAME } from "./template-workbook";

const rows = [
  { kode: "6501001", nama_wilayah: "Desa A", indikator_1: null },
  { kode: "6501002", nama_wilayah: "Desa B", indikator_1: null },
];

describe("renderTemplateWorkbook", () => {
  test("xlsx satu sheet 'Template' dengan header kode, nama_wilayah, indikator_1 dan sel indikator kosong", () => {
    const buffer = renderTemplateWorkbook(rows);

    expect(buffer.subarray(0, 2).toString("latin1")).toBe("PK");
    const workbook = XLSX.read(buffer, { type: "buffer" });
    expect(workbook.SheetNames).toEqual([TEMPLATE_SHEET_NAME]);
    const sheet = workbook.Sheets[TEMPLATE_SHEET_NAME];
    expect(XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { header: 1 })).toEqual([
      ["kode", "nama_wilayah", "indikator_1"],
      ["6501001", "Desa A"],
      ["6501002", "Desa B"],
    ]);
    // Sel indikator tidak ditulis (null), sehingga kolom hanya berisi header untuk diisi user.
    expect(sheet["C2"]).toBeUndefined();
    expect(sheet["A1"]?.v).toBe("kode");
    expect(TEMPLATE_CONTENT_TYPE).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  });

  test("byte deterministik untuk baris yang sama (paritas dengan Nest dibandingkan mentah)", () => {
    expect(renderTemplateWorkbook(rows).equals(renderTemplateWorkbook(rows))).toBe(true);
  });
});
