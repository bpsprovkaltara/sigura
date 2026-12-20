import { describe, expect, test } from "bun:test";
import { buildConcatCode, findSeparateCodeColumns } from "./join-code";

describe("findSeparateCodeColumns", () => {
  test("mendeteksi header kdkab/kdkec/kddesa", () => {
    expect(findSeparateCodeColumns(["kdkab", "kdkec", "kddesa", "nama", "jumlah"])).toEqual({
      kab: "kdkab",
      kec: "kdkec",
      desa: "kddesa",
    });
  });

  test("tidak salah tangkap kolom tak terkait", () => {
    expect(findSeparateCodeColumns(["nama_wilayah", "indikator_1"])).toEqual({});
  });

  test("prefix kab tidak menyerobot kdkabkota", () => {
    expect(findSeparateCodeColumns(["kdkabkota"])).toEqual({ kab: "kdkabkota" });
  });
});

describe("buildConcatCode", () => {
  const segMap = { prov: "kdprov", kab: "kdkab", kec: "kdkec" };

  test("merakit kode lengkap dari segmen dengan kolom prov ada", () => {
    expect(buildConcatCode({ kdprov: "65", kdkab: "1", kdkec: "10" }, segMap, "")).toBe("6501010");
  });

  test("pakai provFallback saat kolom prov tak ada (file per-kab)", () => {
    expect(buildConcatCode({ kdkab: "1", kdkec: "10" }, { kab: "kdkab", kec: "kdkec" }, "65")).toBe("6501010");
  });

  test("berhenti di segmen kosong pertama — kode parsial tetap valid", () => {
    expect(buildConcatCode({ kdprov: "65", kdkab: "1", kdkec: "" }, segMap, "")).toBe("6501");
  });

  test("null bila prov tak ada dan tak ada fallback", () => {
    expect(buildConcatCode({ kdkab: "1" }, { kab: "kdkab" }, "")).toBeNull();
  });

  test("null bila segmen kab lebih panjang dari panjang yang diharapkan", () => {
    expect(buildConcatCode({ kdprov: "65", kdkab: "123" }, segMap, "")).toBeNull();
  });
});
