import { AppError } from "@/core/errors/app-error";

export interface WilkerstatVersionCode {
  code: string;
  year: number;
  semester: number;
}

export function parseVersionCode(raw: unknown): WilkerstatVersionCode {
  const value = String(raw ?? "").trim();
  const match = /^(\d{4})[._]([12])$/.exec(value);
  if (!match) {
    throw new AppError(
      "VALIDATION",
      `Kode versi "${value}" tidak valid — harus YYYY.S atau YYYY_S dengan semester 1 atau 2`,
    );
  }

  const year = Number(match[1]);
  const semester = Number(match[2]);
  return { code: `${year}.${semester}`, year, semester };
}

export function semesterColumnSuffix(code: WilkerstatVersionCode): string {
  return `${String(code.year).slice(2)}_${code.semester}`;
}

export function previousVersionCode(code: WilkerstatVersionCode): WilkerstatVersionCode {
  return code.semester === 2
    ? { code: `${code.year}.1`, year: code.year, semester: 1 }
    : { code: `${code.year - 1}.2`, year: code.year - 1, semester: 2 };
}
