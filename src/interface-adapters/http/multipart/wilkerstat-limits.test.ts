import { describe, expect, test } from "bun:test";
import * as XLSX from "xlsx";
import { AppError } from "@/core/errors/app-error";
import {
    assertSpreadsheetArchiveLimits,
    countGeometryPositions,
} from "./wilkerstat-limits";

function workbook(): Buffer {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([{ code: "6501" }]), "Data");
    return Buffer.from(XLSX.write(book, { bookType: "xlsx", type: "buffer" }));
}

describe("Wilkerstat multipart limits", () => {
    test("menolak spreadsheet dengan metadata ekspansi arsip berisiko", () => {
        const payload = workbook();
        const centralEntry = payload.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
        expect(centralEntry).toBeGreaterThanOrEqual(0);
        payload.writeUInt32LE(64 * 1024 * 1024 + 1, centralEntry + 24);

        expect(() => assertSpreadsheetArchiveLimits(payload, "mfd")).toThrow(AppError);
    });

    test("menghitung posisi polygon valid tanpa rekursi", () => {
        expect(
            countGeometryPositions(
                {
                    type: "Polygon",
                    coordinates: [
                        [
                            [117, 3],
                            [117.01, 3],
                            [117.01, 3.01],
                            [117, 3.01],
                            [117, 3],
                        ],
                    ],
                },
                "slsGeojson",
                "6501010001000101"
            )
        ).toBe(5);
    });

    test("menolak ring polygon yang tidak tertutup", () => {
        expect(() =>
            countGeometryPositions(
                {
                    type: "Polygon",
                    coordinates: [
                        [
                            [117, 3],
                            [117.01, 3],
                            [117.01, 3.01],
                            [117, 3.01],
                        ],
                    ],
                },
                "slsGeojson",
                "6501010001000101"
            )
        ).toThrow("tidak tertutup");
    });
});
