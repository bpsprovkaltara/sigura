import { describe, expect, test } from "bun:test";
import { AppError } from "@/core/errors/app-error";
import type { WilkerstatDataset } from "@/core/entities/wilkerstat/types";
import type { BatchFacts } from "@/core/services/wilkerstat/evaluate-readiness";
import type { WilkerstatVersion } from "@/core/repositories/wilkerstat-repository";
import { reportReadiness, type ReadinessRepository } from "./readiness";

function version(status: WilkerstatVersion["status"] = "DRAFT"): WilkerstatVersion {
    return {
        id: "ver-1",
        code: "2097.1",
        year: 2097,
        semester: 1,
        status,
        legacy: false,
        importedAt: null,
    };
}

function batch(dataset: WilkerstatDataset, scopeCode: string): BatchFacts {
    return {
        id: `${dataset}-${scopeCode}`,
        dataset,
        scopeCode,
        rowCount: 1,
        codeSetHash: "hash",
        importedAt: new Date("2026-01-01T00:00:00Z"),
        stats: null,
    };
}

function completeBatches(): BatchFacts[] {
    return [
        batch("MFD", "65"),
        batch("MSUBSLS", "65"),
        batch("MBS_BS2020", "65"),
        ...["6501", "6502", "6503", "6504", "6571"].map((scopeCode) => batch("POLYGON", scopeCode)),
    ];
}

class FakeReadinessRepository implements ReadinessRepository {
    constructor(
        readonly record: WilkerstatVersion | null,
        readonly batches: BatchFacts[] = [],
    ) {}

    async findVersionByCode(code: string) {
        return this.record?.code === code ? this.record : null;
    }

    async listReadinessBatches() {
        return this.batches;
    }
}

describe("reportReadiness", () => {
    test("versi yang tidak ada → NOT_FOUND", async () => {
        const repository = new FakeReadinessRepository(null);
        await expect(reportReadiness(repository, "2097.1")).rejects.toMatchObject<AppError>({
            code: "NOT_FOUND",
            message: "Versi 2097.1 tidak ditemukan",
        });
    });

    test("draft tanpa batch tidak releasable (fail-closed)", async () => {
        const repository = new FakeReadinessRepository(version("DRAFT"));
        const report = await reportReadiness(repository, "2097_1");
        expect(report.version.code).toBe("2097.1");
        expect(report.releasable).toBe(false);
        expect(report.blockers.length).toBeGreaterThan(0);
    });

    test("versi ACTIVE lengkap tetap tidak releasable", async () => {
        const repository = new FakeReadinessRepository(version("ACTIVE"), completeBatches());
        const report = await reportReadiness(repository, "2097.1");
        expect(report.blockers).toEqual([]);
        expect(report.releasable).toBe(false);
    });
});
