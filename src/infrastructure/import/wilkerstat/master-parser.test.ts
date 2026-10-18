import { describe, expect, test } from "vitest";
import * as XLSX from "xlsx";
import { masterSpec } from "@/core/services/wilkerstat/datasets";
import { parseVersionCode } from "@/core/services/wilkerstat/version-code";
import { WilkerstatMasterParser } from "./master-parser";

const parser = new WilkerstatMasterParser();
const mfd = masterSpec("MFD");

function workbook(rows: Record<string, unknown>[]): Buffer {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), "Data");
    return Buffer.from(XLSX.write(book, { bookType: "xlsx", type: "buffer" }));
}

function mfdRow(iddesa: string): Record<string, unknown> {
    return {
        semester: "2025.2",
        kdprov: "65",
        kdkab: iddesa.slice(0, 4),
        kdkec: iddesa.slice(4, 7),
        kddesa: iddesa.slice(7, 10),
        iddesa,
        nmprov: "Kalimantan Utara",
        nmkab: "Kabupaten",
        nmkec: "Kecamatan",
        nmdesa: `Desa ${iddesa}`,
        latitude: 3,
        longitude: 117,
        jml_subsls: 1,
        jml_sls: 1,
        jml_nonsls: 0,
        jml_bs: 1,
    };
}

describe("WilkerstatMasterParser", () => {
    test("menerima satu master MFD yang mencakup lima kabupaten/kota", () => {
        const result = parser.parse(
            workbook(["6501010001", "6502010001", "6503010001", "6504010001", "6571010001"].map(mfdRow)),
            mfd,
            parseVersionCode("2025.2")
        );

        expect(result.rowCount).toBe(5);
        expect(result.stats.perKabupaten).toEqual({
            "6501": 1,
            "6502": 1,
            "6503": 1,
            "6504": 1,
            "6571": 1,
        });
    });

    test("menolak kode desa duplikat", () => {
        expect(() =>
            parser.parse(
                workbook([
                    ...["6501010001", "6502010001", "6503010001", "6504010001", "6571010001"].map(mfdRow),
                    mfdRow("6501010001"),
                ]),
                mfd,
                parseVersionCode("2025.2")
            )
        ).toThrow('Kode "6501010001" muncul lebih dari sekali');
    });
});
