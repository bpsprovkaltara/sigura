import * as XLSX from "xlsx";
import { AppError } from "@/core/errors/app-error";

export function parseThematicSpreadsheet(file: Buffer): Record<string, unknown>[] {
  let rows: Record<string, unknown>[];
  try {
    const workbook = XLSX.read(file, { type: "buffer" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json(sheet, { defval: null, raw: true }) as Record<string, unknown>[];
  } catch {
    throw new AppError("VALIDATION", "File tidak bisa diparse sebagai Excel/CSV");
  }
  if (rows.length === 0) throw new AppError("VALIDATION", "File tidak berisi baris data");
  return rows;
}
