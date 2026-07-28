import { BadRequestException } from "@nestjs/common";

export interface WilkerstatVersionCode {
    /** Bentuk kanonik yang dipakai DB dan API: "2025.2". */
    code: string;
    year: number;
    semester: number;
}

/**
 * File master BPS menulis semester sebagai "2025_2", sedangkan
 * `WilkerstatVersion.code` sudah terdenormalisasi ke Submission dan
 * ThematicDataset sebagai "2025.2". Normalisasi di batas parsing, bukan
 * migrasi string.
 */
export function parseVersionCode(raw: unknown): WilkerstatVersionCode {
    const value = String(raw ?? "").trim();
    const match = /^(\d{4})[._]([12])$/.exec(value);
    if (!match) {
        throw new BadRequestException(
            `Kode versi "${value}" tidak valid — harus YYYY.S atau YYYY_S dengan semester 1 atau 2`
        );
    }
    const year = Number(match[1]);
    const semester = Number(match[2]);
    return { code: `${year}.${semester}`, year, semester };
}

/** Suffix kolom pada file hirarki: "2025.2" → "25_2". */
export function semesterColumnSuffix(code: WilkerstatVersionCode): string {
    return `${String(code.year).slice(2)}_${code.semester}`;
}

/** Semester tepat sebelum `code`. 2025.1 → 2024.2. */
export function previousVersionCode(code: WilkerstatVersionCode): WilkerstatVersionCode {
    return code.semester === 2
        ? { code: `${code.year}.1`, year: code.year, semester: 1 }
        : { code: `${code.year - 1}.2`, year: code.year - 1, semester: 2 };
}
