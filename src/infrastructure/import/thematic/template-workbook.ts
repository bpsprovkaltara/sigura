import * as XLSX from "xlsx";
import type { ThematicTemplateRow } from "@/core/entities/thematic";

export const TEMPLATE_SHEET_NAME = "Template";
export const TEMPLATE_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * Serialisasi template ke workbook xlsx satu sheet "Template" (header dari kunci baris,
 * sel `indikator_1` kosong). Byte deterministik untuk baris yang sama — uji paritas
 * integrasi membandingkannya langsung dengan hasil Nest `buildTemplate`.
 */
export function renderTemplateWorkbook(rows: readonly ThematicTemplateRow[]): Buffer {
  const sheet = XLSX.utils.json_to_sheet([...rows]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, TEMPLATE_SHEET_NAME);
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
