import { BadRequestException, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import * as XLSX from "xlsx";
import { PROVINCE_CODE, REQUIRED_KABUPATEN_CODES } from "./levels";
import {
    hashCodeSet,
    MasterDatasetSpec,
    MasterRowValues,
    ParsedMasterRow,
} from "./wilkerstat-datasets";
import {
    assertSpreadsheetArchiveLimits,
    MAX_IMPORT_FILE_BYTES,
    MAX_XLSX_ROWS,
} from "./wilkerstat-input-limits";
import { parseVersionCode, WilkerstatVersionCode } from "./wilkerstat-version-code";

const ZIP_MAGIC = 0x04034b50;

export interface ParsedMasterFile {
    rows: ParsedMasterRow[];
    rowCount: number;
    codeSetHash: string;
    stats: Prisma.InputJsonValue;
}

/**
 * Satu parser untuk semua master xlsx. Bentuk file identik — satu sheet, satu
 * baris header, satu kolom kode — jadi yang berbeda hanya spesifikasi kolom
 * di `wilkerstat-datasets.ts`.
 */
@Injectable()
export class WilkerstatMasterParser {
    parse(
        buffer: Buffer,
        spec: MasterDatasetSpec,
        version: WilkerstatVersionCode
    ): ParsedMasterFile {
        assertSpreadsheetContent(buffer, spec.label);
        assertSpreadsheetArchiveLimits(buffer, spec.label);

        const columns = spec.columns(version);
        const records = readSheet(buffer, spec.label);
        if (records.length === 0) {
            throw new BadRequestException(`File "${spec.label}" tidak memiliki baris data`);
        }
        assertHeaders(records[0], columns.required, spec.label);

        const rows: ParsedMasterRow[] = [];
        const seen = new Set<string>();
        const codesPerKabupaten = new Map<string, string[]>();
        const warnings = new WarningLog();

        for (const record of records) {
            const rowVersion = parseVersionCode(record.semester);
            if (rowVersion.code !== version.code) {
                throw new BadRequestException(
                    `File "${spec.label}" berisi semester ${rowVersion.code}, sedangkan versi yang diimpor ${version.code}`
                );
            }

            const code = String(record[columns.code] ?? "").trim();
            assertCode(code, spec);
            if (seen.has(code)) {
                throw new BadRequestException(`Kode "${code}" muncul lebih dari sekali di "${spec.label}"`);
            }
            seen.add(code);

            spec.validateRow?.(record, { code, version, warn: (kind, at) => warnings.add(kind, at) });

            const kdkab = code.slice(0, 4);
            const kabCodes = codesPerKabupaten.get(kdkab);
            if (kabCodes) {
                kabCodes.push(code);
            } else {
                codesPerKabupaten.set(kdkab, [code]);
            }

            rows.push({
                code,
                kdkab,
                // Kode kec/desa diturunkan dari kode itu sendiri supaya
                // absolut dan seragam lintas dataset — kolom kdkec/kddesa di
                // sumber bersifat relatif ("010", "001").
                kdkec: code.slice(0, 7),
                kddesa: code.slice(0, 10),
                name: String(record[columns.name] ?? "").trim() || code,
                data: record as Prisma.InputJsonValue,
            });
        }

        assertAllKabupatenPresent(codesPerKabupaten, spec.label);

        return {
            rows,
            rowCount: rows.length,
            codeSetHash: hashCodeSet(rows.map((row) => row.code)),
            stats: {
                rowCount: rows.length,
                perKabupaten: Object.fromEntries(
                    [...codesPerKabupaten]
                        .sort(([a], [b]) => a.localeCompare(b))
                        .map(([kab, codes]) => [kab, codes.length])
                ),
                // Paket polygon datang per kabupaten sedangkan master per
                // provinsi, jadi pembandingnya harus tersedia per kabupaten juga.
                codeSetHashPerKabupaten: Object.fromEntries(
                    [...codesPerKabupaten]
                        .sort(([a], [b]) => a.localeCompare(b))
                        .map(([kab, codes]) => [kab, hashCodeSet(codes)])
                ),
                warnings: warnings.toJSON(),
                ...(spec.summarize?.(rows) ?? {}),
            } as Prisma.InputJsonValue,
        };
    }
}

const MAX_WARNING_SAMPLES = 20;

/**
 * Menyimpan jumlah penuh per jenis warning tapi hanya sebagian kodenya —
 * `stats` ikut setiap listing batch, jadi tidak boleh tumbuh sebesar file.
 */
class WarningLog {
    private readonly counts = new Map<string, number>();
    private readonly samples = new Map<string, string[]>();

    add(kind: string, code: string): void {
        this.counts.set(kind, (this.counts.get(kind) ?? 0) + 1);
        const sample = this.samples.get(kind) ?? [];
        if (sample.length < MAX_WARNING_SAMPLES) {
            sample.push(code);
            this.samples.set(kind, sample);
        }
    }

    toJSON(): Array<{ kind: string; count: number; sample: string[] }> {
        return [...this.counts].map(([kind, count]) => ({
            kind,
            count,
            sample: this.samples.get(kind) ?? [],
        }));
    }
}

function assertSpreadsheetContent(buffer: Buffer, label: string): void {
    if (buffer.length === 0) {
        throw new BadRequestException(`File "${label}" kosong`);
    }
    if (buffer.length > MAX_IMPORT_FILE_BYTES) {
        throw new BadRequestException(`File "${label}" melebihi batas 20MB`);
    }
    if (buffer.length < 4 || buffer.readUInt32LE(0) !== ZIP_MAGIC) {
        throw new BadRequestException(`File "${label}" bukan berkas XLSX yang valid`);
    }
}

function readSheet(buffer: Buffer, label: string): MasterRowValues[] {
    let workbook: XLSX.WorkBook;
    try {
        workbook = XLSX.read(buffer, {
            type: "buffer",
            sheets: 0,
            sheetRows: MAX_XLSX_ROWS + 2,
        });
    } catch {
        throw new BadRequestException(`File "${label}" tidak dapat dibaca sebagai XLSX`);
    }

    const sheetName = workbook.SheetNames[0];
    const sheet = sheetName ? workbook.Sheets[sheetName] : undefined;
    if (!sheet) {
        throw new BadRequestException(`File "${label}" tidak memiliki sheet`);
    }

    const records = XLSX.utils.sheet_to_json<MasterRowValues>(sheet, { defval: "" });
    if (records.length > MAX_XLSX_ROWS) {
        throw new BadRequestException(`File "${label}" melebihi ${MAX_XLSX_ROWS} baris`);
    }
    // Header dinormalkan sekali di sini supaya seluruh spesifikasi kolom boleh
    // memakai huruf kecil apa adanya.
    return records.map((record) =>
        Object.fromEntries(
            Object.entries(record).map(([key, value]) => [key.trim().toLowerCase(), value])
        )
    );
}

function assertHeaders(sample: MasterRowValues, required: readonly string[], label: string): void {
    const present = new Set(Object.keys(sample));
    const missing = required.filter((column) => !present.has(column));
    if (missing.length > 0) {
        throw new BadRequestException(
            `File "${label}" kehilangan kolom: ${missing.join(", ")}`
        );
    }
}

function assertCode(code: string, spec: MasterDatasetSpec): void {
    if (code.length !== spec.codeLength) {
        throw new BadRequestException(
            `Kode "${code}" di "${spec.label}" harus ${spec.codeLength} karakter`
        );
    }
    if (!code.startsWith(PROVINCE_CODE)) {
        throw new BadRequestException(
            `Kode "${code}" di "${spec.label}" bukan wilayah ${PROVINCE_CODE} (Kalimantan Utara)`
        );
    }
    if (!REQUIRED_KABUPATEN_CODES.includes(code.slice(0, 4) as (typeof REQUIRED_KABUPATEN_CODES)[number])) {
        throw new BadRequestException(
            `Kode "${code}" di "${spec.label}" bukan milik kabupaten/kota Kalimantan Utara`
        );
    }
}

function assertAllKabupatenPresent(perKabupaten: Map<string, unknown>, label: string): void {
    const missing = REQUIRED_KABUPATEN_CODES.filter((kabCode) => !perKabupaten.has(kabCode));
    if (missing.length > 0) {
        throw new BadRequestException(
            `File "${label}" tidak memuat kabupaten/kota: ${missing.join(", ")} — master harus satu file kompilasi provinsi`
        );
    }
}
