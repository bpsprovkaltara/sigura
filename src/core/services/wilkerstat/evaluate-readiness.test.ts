import { describe, expect, test } from "bun:test";
import { REQUIRED_KABUPATEN_CODES } from "@/core/entities/wilkerstat/levels";
import { hashCodeSet } from "./datasets";
import { type BatchFacts, evaluateReadiness } from "./evaluate-readiness";

/** Angka nyata drop BPS 2025.2 provinsi 65. */
const SUBSLS = 3478;
const SLS = 3164;
const BS2020 = 2909;

const desaHash = hashCodeSet(["6501010001", "6502010001", "6503010001", "6504010001", "6571010001"]);
const perKab = (prefix: string) =>
    Object.fromEntries(REQUIRED_KABUPATEN_CODES.map((kab) => [kab, `${prefix}:${kab}`]));

function batch(
    dataset: string,
    scopeCode: string,
    rowCount: number,
    stats: Record<string, unknown>,
    codeSetHash = `${dataset}-hash`
): BatchFacts {
    return {
        id: `${dataset}-${scopeCode}`,
        dataset: dataset as BatchFacts["dataset"],
        scopeCode,
        rowCount,
        codeSetHash,
        importedAt: new Date("2026-07-25T00:00:00Z"),
        stats: stats as BatchFacts["stats"],
    };
}

function mfd(overrides: Partial<Record<"subsls" | "sls" | "nonsls" | "bs", number>> = {}) {
    return batch(
        "MFD",
        "65",
        484,
        {
            declared: { subsls: SUBSLS, sls: 2109, nonsls: 1055, bs: BS2020, ...overrides },
            codeSetHashPerKabupaten: perKab("mfd"),
        },
        desaHash
    );
}

function msubsls() {
    return batch("MSUBSLS", "65", SUBSLS, {
        distinctSls: SLS,
        desaCodeSetHash: desaHash,
        codeSetHashPerKabupaten: perKab("subsls"),
    });
}

function mbs2020() {
    return batch("MBS_BS2020", "65", BS2020, {
        codeSetHashPerKabupaten: perKab("bs2020"),
    });
}

function polygon(kabCode: string, overrides: Record<string, string> = {}) {
    return batch("POLYGON", kabCode, 0, {
        layers: {
            SUB_SLS: { codeSetHash: overrides.SUB_SLS ?? `subsls:${kabCode}` },
            BS_2020: { codeSetHash: overrides.BS_2020 ?? `bs2020:${kabCode}` },
        },
    });
}

const fullMasters = () => [mfd(), msubsls(), mbs2020()];
const fullPolygons = () => REQUIRED_KABUPATEN_CODES.map((kab) => polygon(kab));

function checkStatus(batches: BatchFacts[], id: string) {
    return evaluateReadiness(batches, true).checks.find((check) => check.id === id)?.status;
}

describe("evaluateReadiness", () => {
    test("versi lengkap dan konsisten boleh dirilis", () => {
        const report = evaluateReadiness([...fullMasters(), ...fullPolygons()], true);
        expect(report.blockers).toEqual([]);
        expect(report.releasable).toBe(true);
        expect(report.checks.every((check) => check.status === "PASS")).toBe(true);
    });

    test("versi non-DRAFT tidak pernah releasable", () => {
        expect(evaluateReadiness([...fullMasters(), ...fullPolygons()], false).releasable).toBe(false);
    });

    test("master boleh diimpor dalam urutan bebas — hanya polygon yang terkunci", () => {
        const report = evaluateReadiness([mbs2020(), mfd()], true);
        const masterSlots = report.slots.filter((slot) => slot.dataset !== "POLYGON");
        expect(masterSlots.every((slot) => !slot.locked)).toBe(true);

        const polygonSlots = report.slots.filter((slot) => slot.dataset === "POLYGON");
        expect(polygonSlots).toHaveLength(5);
        expect(polygonSlots.every((slot) => slot.locked)).toBe(true);
        expect(polygonSlots[0].lockReason).toContain("Master Sub SLS");
    });

    test("polygon terbuka setelah msubsls dan mbs2020 ada", () => {
        const report = evaluateReadiness(fullMasters(), true);
        expect(report.slots.filter((slot) => slot.dataset === "POLYGON").every((s) => s.locked)).toBe(
            false
        );
    });

    test("tiap cross-check MFD gagal saat satu angka digeser", () => {
        expect(checkStatus([mfd({ subsls: SUBSLS + 1 }), msubsls(), mbs2020()], "mfd-subsls")).toBe(
            "FAIL"
        );
        expect(checkStatus([mfd({ sls: 2110 }), msubsls(), mbs2020()], "mfd-sls")).toBe("FAIL");
        expect(checkStatus([mfd({ bs: BS2020 - 1 }), msubsls(), mbs2020()], "mfd-bs")).toBe("FAIL");
    });

    test("set desa MFD dan msubsls harus identik", () => {
        const mismatched = batch("MSUBSLS", "65", SUBSLS, {
            distinctSls: SLS,
            desaCodeSetHash: hashCodeSet(["6501010001"]),
            codeSetHashPerKabupaten: perKab("subsls"),
        });
        expect(checkStatus([mfd(), mismatched, mbs2020()], "desa-set")).toBe("FAIL");
    });

    test("cross-check menunggu, bukan gagal, saat master pasangannya belum ada", () => {
        const report = evaluateReadiness([mfd()], true);
        expect(report.checks.find((check) => check.id === "mfd-subsls")?.status).toBe("PENDING");
        expect(report.blockers).toContain("Master Sub SLS belum diimpor");
        expect(report.releasable).toBe(false);
    });

    test("MBS 2010 tidak pernah memblokir rilis", () => {
        const report = evaluateReadiness([...fullMasters(), ...fullPolygons()], true);
        const slot = report.slots.find((entry) => entry.dataset === "MBS_BS2010");
        expect(slot?.present).toBe(false);
        expect(slot?.requiredForRelease).toBe(false);
        expect(report.releasable).toBe(true);
        expect(report.checks.some((check) => check.id.includes("BS_2010"))).toBe(false);
    });

    test("reimport master yang mengubah kode membuat polygon gagal tanpa flag tersimpan", () => {
        const reimported = batch("MSUBSLS", "65", SUBSLS, {
            distinctSls: SLS,
            desaCodeSetHash: desaHash,
            codeSetHashPerKabupaten: perKab("subsls-baru"),
        });
        const report = evaluateReadiness([mfd(), reimported, mbs2020(), ...fullPolygons()], true);
        const failed = report.checks.filter((check) => check.status === "FAIL");
        expect(failed).toHaveLength(REQUIRED_KABUPATEN_CODES.length);
        expect(failed[0].detail).toContain("MSUBSLS");
        expect(report.releasable).toBe(false);
    });

    test("paket polygon yang kurang satu kabupaten memblokir rilis", () => {
        const partial = fullPolygons().slice(0, 4);
        const report = evaluateReadiness([...fullMasters(), ...partial], true);
        expect(report.blockers).toContain("Polygon 6571 belum diimpor");
    });

    test("warning ikut terkumpul dengan sumbernya", () => {
        const withWarning = batch(
            "MFD",
            "65",
            484,
            {
                declared: { subsls: SUBSLS, sls: 2109, nonsls: 1055, bs: BS2020 },
                codeSetHashPerKabupaten: perKab("mfd"),
                warnings: [{ kind: "desaTanpaKoordinat", count: 27, sample: ["6501100003"] }],
            },
            desaHash
        );
        const report = evaluateReadiness([withWarning], true);
        expect(report.warnings).toEqual([
            { scope: "MFD", kind: "desaTanpaKoordinat", count: 27, sample: ["6501100003"] },
        ]);
        // Warning bukan blocker.
        expect(report.blockers).not.toContain("desaTanpaKoordinat");
    });
});
