import { describe, expect, test } from "vitest";
import { REQUIRED_KABUPATEN_CODES } from "@/core/entities/wilkerstat/levels";
import { evaluateReadiness, type BatchFacts } from "./evaluate-readiness";

function batch(
    dataset: BatchFacts["dataset"],
    scopeCode: string,
    rowCount: number,
    stats: Record<string, unknown> = {},
    codeSetHash = `${dataset}-hash`
): BatchFacts {
    return { id: `${dataset}-${scopeCode}`, dataset, scopeCode, rowCount, codeSetHash, importedAt: new Date(), stats };
}

describe("evaluateReadiness", () => {
    test("mengunci slot polygon sebelum master Sub SLS dan BS 2020 tersedia", () => {
        const report = evaluateReadiness([], true);

        expect(report.slots.filter((slot) => slot.dataset === "POLYGON")).toHaveLength(5);
        expect(report.slots.find((slot) => slot.dataset === "POLYGON")?.locked).toBe(true);
        expect(report.releasable).toBe(false);
    });

    test("menjadikan hash polygon yang tidak sama sebagai blocker rilis", () => {
        const hashes = Object.fromEntries(REQUIRED_KABUPATEN_CODES.map((kab) => [kab, `master-${kab}`]));
        const batches: BatchFacts[] = [
            batch("MFD", "65", 1, { declared: { subsls: 1, sls: 1, nonsls: 0, bs: 1 } }, "desa"),
            batch("MSUBSLS", "65", 1, { distinctSls: 1, desaCodeSetHash: "desa", codeSetHashPerKabupaten: hashes }),
            batch("MBS_BS2020", "65", 1, { codeSetHashPerKabupaten: hashes }),
            ...REQUIRED_KABUPATEN_CODES.map((kab) =>
                batch("POLYGON", kab, 0, { layers: { SUB_SLS: { codeSetHash: `master-${kab}` }, BS_2020: { codeSetHash: kab === "6501" ? "salah" : `master-${kab}` } } })
            ),
        ];

        const report = evaluateReadiness(batches, true);
        expect(report.releasable).toBe(false);
        expect(report.blockers).toContain("Kode geometri BS_2020 kabupaten 6501 tidak sama dengan MBS_BS2020");
    });

    test("meneruskan warning batch tanpa menjadikannya blocker", () => {
        const report = evaluateReadiness([
            batch("MFD", "65", 1, { warnings: [{ kind: "desaTanpaKoordinat", count: 1, sample: ["6501010001"] }] }),
        ], false);

        expect(report.warnings).toEqual([
            { scope: "MFD", kind: "desaTanpaKoordinat", count: 1, sample: ["6501010001"] },
        ]);
    });
});
