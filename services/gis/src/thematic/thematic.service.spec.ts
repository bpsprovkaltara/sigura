import { describe, expect, test } from "bun:test";
import { buildConcatCode, findSeparateCodeColumns } from "./thematic.service";

describe("findSeparateCodeColumns", () => {
    test("mendeteksi header kdkab/kdkec/kddesa", () => {
        const seg = findSeparateCodeColumns(["kdkab", "kdkec", "kddesa", "nama", "jumlah"]);
        expect(seg).toEqual({ kab: "kdkab", kec: "kdkec", desa: "kddesa" });
    });

    test("tidak salah tangkap kolom tak terkait", () => {
        const seg = findSeparateCodeColumns(["nama_wilayah", "indikator_1"]);
        expect(seg).toEqual({});
    });

    test("prefix kab tidak menyerobot kdkabkota", () => {
        // "kab" prefix bukan yang pertama dicoba — "kdkabkota" harus tetap match ke prefix panjangnya sendiri
        const seg = findSeparateCodeColumns(["kdkabkota"]);
        expect(seg).toEqual({ kab: "kdkabkota" });
    });
});

describe("buildConcatCode", () => {
    const segMap = { prov: "kdprov", kab: "kdkab", kec: "kdkec" };

    test("merakit kode lengkap dari segmen dengan kolom prov ada", () => {
        const code = buildConcatCode({ kdprov: "65", kdkab: "1", kdkec: "10" }, segMap, "");
        expect(code).toBe("6501010");
    });

    test("pakai provFallback saat kolom prov tak ada (file per-kab)", () => {
        const segMapNoProv = { kab: "kdkab", kec: "kdkec" };
        const code = buildConcatCode({ kdkab: "1", kdkec: "10" }, segMapNoProv, "65");
        expect(code).toBe("6501010");
    });

    test("berhenti di segmen kosong pertama — kode parsial tetap valid", () => {
        const code = buildConcatCode({ kdprov: "65", kdkab: "1", kdkec: "" }, segMap, "");
        expect(code).toBe("6501");
    });

    test("null bila prov tak ada dan tak ada fallback", () => {
        const segMapNoProv = { kab: "kdkab" };
        const code = buildConcatCode({ kdkab: "1" }, segMapNoProv, "");
        expect(code).toBeNull();
    });

    test("null bila segmen kab lebih panjang dari panjang yang diharapkan", () => {
        const code = buildConcatCode({ kdprov: "65", kdkab: "123" }, segMap, "");
        expect(code).toBeNull();
    });
});
