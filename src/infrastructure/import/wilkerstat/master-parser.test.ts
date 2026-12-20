import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as XLSX from "xlsx";
import { hashCodeSet, masterSpec, resolveMasterDataset } from "@/core/services/wilkerstat/datasets";
import { WilkerstatMasterParser } from "./master-parser";
import { parseVersionCode } from "@/core/services/wilkerstat/version-code";

const parser = new WilkerstatMasterParser();
const version = parseVersionCode("2025.2");
const repositoryRoot = fileURLToPath(new URL("../../../..", import.meta.url));
const masterDir = resolve(repositoryRoot, "docs/6500/Master");
const hierarchyDir = resolve(repositoryRoot, "docs/6500/Hirarki");

const KAB_CODES = ["6501", "6502", "6503", "6504", "6571"];

function toBuffer(rows: Record<string, unknown>[]): Buffer {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), "Sheet 1");
    return Buffer.from(XLSX.write(book, { bookType: "xlsx", type: "buffer" }));
}

/** Satu baris msubsls sintetis yang lolos seluruh aturan. */
function subSlsRow(code: string, overrides: Record<string, unknown> = {}) {
    return {
        semester: "2025_2",
        idsubsls: code,
        nmsls: `RT ${code.slice(-4)}`,
        jenis: "SLS",
        kdprov: "65",
        nmprov: "KALIMANTAN UTARA",
        kdkab: code.slice(2, 4),
        nmkab: "MALINAU",
        kdkec: code.slice(4, 7),
        nmkec: "SUNGAI BOH",
        kddesa: code.slice(7, 10),
        nmdesa: "MAHAK BARU",
        kdsls: code.slice(10, 14),
        kdsubsls: code.slice(14, 16),
        ...overrides,
    };
}

/** Satu baris per kabupaten wajib, supaya cek kelengkapan provinsi lolos. */
function allKabupatenRows(overrides: Record<string, unknown> = {}) {
    return KAB_CODES.map((kab, index) =>
        subSlsRow(`${kab}01000${index + 1}000100`, overrides)
    );
}

describe("WilkerstatMasterParser — aturan", () => {
    const spec = masterSpec("MSUBSLS");

    test("menerima file provinsi yang lengkap", () => {
        const parsed = parser.parse(toBuffer(allKabupatenRows()), spec, version);
        expect(parsed.rowCount).toBe(5);
        expect(parsed.rows[0].kdkab).toBe(parsed.rows[0].code.slice(0, 4));
        expect(parsed.rows[0].kddesa).toBe(parsed.rows[0].code.slice(0, 10));
    });

    test("menormalkan semester 2025_2 dan menolak semester lain", () => {
        expect(parseVersionCode("2025_2").code).toBe("2025.2");
        expect(() =>
            parser.parse(toBuffer(allKabupatenRows({ semester: "2025_1" })), spec, version)
        ).toThrow("2025.1");
    });

    test("menolak file yang tidak memuat kelima kabupaten", () => {
        expect(() => parser.parse(toBuffer([subSlsRow("6501010001000100")]), spec, version)).toThrow(
            "6502"
        );
    });

    test("menolak panjang kode yang salah", () => {
        const rows = allKabupatenRows();
        rows[0].idsubsls = "65010100010001";
        expect(() => parser.parse(toBuffer(rows), spec, version)).toThrow("16 karakter");
    });

    test("menolak kode di luar Kalimantan Utara", () => {
        const rows = allKabupatenRows();
        rows[0].idsubsls = "6401010001000100";
        expect(() => parser.parse(toBuffer(rows), spec, version)).toThrow("Kalimantan Utara");
    });

    test("menolak kode duplikat", () => {
        const rows = [...allKabupatenRows(), subSlsRow("6501010001000100")];
        rows[0].idsubsls = "6501010001000100";
        expect(() => parser.parse(toBuffer(rows), spec, version)).toThrow("lebih dari sekali");
    });

    test("menolak jenis selain SLS/NONSLS", () => {
        expect(() =>
            parser.parse(toBuffer(allKabupatenRows({ jenis: "RT" })), spec, version)
        ).toThrow("SLS atau NONSLS");
    });

    test("menolak kolom yang hilang", () => {
        const rows = allKabupatenRows().map((row) => {
            const copy = { ...row } as Record<string, unknown>;
            delete copy.jenis;
            return copy;
        });
        expect(() => parser.parse(toBuffer(rows), spec, version)).toThrow("jenis");
    });

    test("menolak file yang bukan XLSX", () => {
        expect(() => parser.parse(Buffer.from("bukan xlsx"), spec, version)).toThrow("XLSX");
    });

    test("menolak file kosong", () => {
        expect(() => parser.parse(Buffer.alloc(0), spec, version)).toThrow("kosong");
    });

    test("menolak file MBS yang tertukar generasinya", () => {
        const bsSpec = masterSpec("MBS_BS2020");
        const rows = KAB_CODES.map((kab) => ({
            semester: "2025_2",
            idbs: `${kab}010001001P`,
            tipe: "BS2010",
            kdprov: "65",
            kdkab: kab.slice(2),
            kdkec: "010",
            kddesa: "001",
            kdbs: "001P",
        }));
        expect(() => parser.parse(toBuffer(rows), bsSpec, version)).toThrow("BS2020");
    });

    test("codeSetHash tidak bergantung urutan baris", () => {
        const rows = allKabupatenRows();
        const forward = parser.parse(toBuffer(rows), spec, version).codeSetHash;
        const reversed = parser.parse(toBuffer([...rows].reverse()), spec, version).codeSetHash;
        expect(forward).toBe(reversed);
        expect(hashCodeSet(["b", "a"])).toBe(hashCodeSet(["a", "b"]));
        expect(hashCodeSet(["a", "b"])).not.toBe(hashCodeSet(["a", "c"]));
    });

    test("slug dataset dipetakan dua arah", () => {
        expect(resolveMasterDataset("mbs-bs2020").dataset).toBe("MBS_BS2020");
        expect(resolveMasterDataset("MBS_BS2010").dataset).toBe("MBS_BS2010");
        expect(() => resolveMasterDataset("mbs-bs2030")).toThrow("tidak dikenal");
    });
});

/**
 * Angka acuan dari drop BPS 2025_2 provinsi 65. File ini tidak ikut repo, jadi
 * blok ini otomatis dilewati di clone yang tidak punya `docs/6500/`.
 */
const realFiles: Array<{ dataset: string; file: string; rows: number }> = [
    { dataset: "mfd", file: resolve(masterDir, "mfd_25_2_65.xlsx"), rows: 484 },
    { dataset: "msubsls", file: resolve(masterDir, "msubsls_25_2_65.xlsx"), rows: 3478 },
    { dataset: "mbs-bs2020", file: resolve(masterDir, "mbs_bs2020_25_2_65.xlsx"), rows: 2909 },
    { dataset: "mbs-bs2010", file: resolve(masterDir, "mbs_bs2010_25_2_65.xlsx"), rows: 2780 },
    { dataset: "hirarki-sls", file: resolve(hierarchyDir, "hirarki_sls_25_2_65.xlsx"), rows: 3478 },
];

describe.skipIf(!realFiles.every((entry) => existsSync(entry.file)))(
    "WilkerstatMasterParser — file 2025.2 nyata",
    () => {
        for (const entry of realFiles) {
            test(`${entry.dataset} terbaca ${entry.rows} baris`, async () => {
                const buffer = await readFile(entry.file);
                const parsed = parser.parse(buffer, resolveMasterDataset(entry.dataset), version);
                expect(parsed.rowCount).toBe(entry.rows);
                expect(new Set(parsed.rows.map((row) => row.code)).size).toBe(entry.rows);
                expect(new Set(parsed.rows.map((row) => row.kdkab))).toEqual(new Set(KAB_CODES));
            });
        }

        test("desa berkoordinat 0,0 jadi warning, bukan penolakan", async () => {
            const buffer = await readFile(resolve(masterDir, "mfd_25_2_65.xlsx"));
            const parsed = parser.parse(buffer, resolveMasterDataset("mfd"), version);
            const stats = parsed.stats as {
                warnings: Array<{ kind: string; count: number }>;
            };
            const missing = stats.warnings.find((entry) => entry.kind === "desaTanpaKoordinat");
            expect(missing?.count).toBe(27);
            expect(parsed.rowCount).toBe(484);
        });

        test("idbs BS2010 dan BS2020 boleh bertabrakan karena dipisah dataset", async () => {
            const [bs2020, bs2010] = await Promise.all([
                readFile(resolve(masterDir, "mbs_bs2020_25_2_65.xlsx")),
                readFile(resolve(masterDir, "mbs_bs2010_25_2_65.xlsx")),
            ]);
            const codes2020 = new Set(
                parser.parse(bs2020, resolveMasterDataset("mbs-bs2020"), version).rows.map((r) => r.code)
            );
            const parsed2010 = parser.parse(bs2010, resolveMasterDataset("mbs-bs2010"), version);
            const collisions = parsed2010.rows.filter((row) => codes2020.has(row.code));
            expect(collisions.length).toBeGreaterThan(1000);
        });
    }
);

const mfdParser = new WilkerstatMasterParser();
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
        const result = mfdParser.parse(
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
            mfdParser.parse(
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
