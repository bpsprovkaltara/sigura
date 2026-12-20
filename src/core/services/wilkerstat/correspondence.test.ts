import { describe, expect, test } from "bun:test";
import { correspondenceEntries } from "./correspondence";

const previous = "idsubsls_94_1";

describe("correspondenceEntries", () => {
    test("maps hierarchy labels and skips an unchanged code", () => {
        const entries = correspondenceEntries(
            [
                { code: "6501010001000101", data: { [previous]: "6501010001000199", ket_perub: "pecah" } },
                { code: "6501010001000102", data: { [previous]: "6501010001000102", ket_perub: "-" } },
                { code: "6501010001000103", data: { [previous]: "", ket_perub: "BARU" } },
                { code: "6501010001000104", data: { [previous]: "6501010001000188", ket_perub: "LAIN" } },
            ],
            "ver-new",
            "2094.2",
            "ver-old"
        );

        expect(entries).toEqual([
            {
                fromVersionId: "ver-old",
                toVersionId: "ver-new",
                fromCode: "6501010001000199",
                toCode: "6501010001000101",
                type: "SPLIT",
            },
            {
                fromVersionId: "ver-old",
                toVersionId: "ver-new",
                fromCode: "",
                toCode: "6501010001000103",
                type: "NEW",
            },
            {
                fromVersionId: "ver-old",
                toVersionId: "ver-new",
                fromCode: "6501010001000188",
                toCode: "6501010001000104",
                type: "RENAME",
            },
        ]);
    });
});
