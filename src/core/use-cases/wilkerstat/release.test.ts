import { describe, expect, test } from "bun:test";
import { AppError } from "@/core/errors/app-error";
import type { WilkerstatDataset } from "@/core/entities/wilkerstat/types";
import type { BatchFacts } from "@/core/services/wilkerstat/evaluate-readiness";
import type { WilkerstatTransaction, WilkerstatVersion } from "@/core/repositories/wilkerstat-repository";
import { releaseVersion, rollbackVersion, type ReleaseRepository } from "./release";

const TX = {} as WilkerstatTransaction;

function version(status: WilkerstatVersion["status"], id = "ver-new"): WilkerstatVersion {
    return {
        id,
        code: "2094.2",
        year: 2094,
        semester: 2,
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

function readyBatches(): BatchFacts[] {
    return [
        batch("MFD", "65"),
        batch("MSUBSLS", "65"),
        batch("MBS_BS2020", "65"),
        ...["6501", "6502", "6503", "6504", "6571"].map((scopeCode) => batch("POLYGON", scopeCode)),
    ];
}

class FakeReleaseRepository implements ReleaseRepository {
    locked = true;
    batches: BatchFacts[] = [];
    active: WilkerstatVersion | null = null;
    readonly calls: string[] = [];
    correspondences = 0;

    constructor(readonly versions: WilkerstatVersion[]) {}

    async transaction<T>(work: (tx: WilkerstatTransaction) => Promise<T>): Promise<T> {
        this.calls.push("transaction");
        return work(TX);
    }

    async tryAcquireLock(): Promise<boolean> {
        return this.locked;
    }

    async findVersionByCode(code: string): Promise<WilkerstatVersion | null> {
        return this.versions.find((item) => item.code === code) ?? null;
    }

    async listReadinessBatches(): Promise<BatchFacts[]> {
        return this.batches;
    }

    async listCurrentMasterRows() {
        return [];
    }

    async materializeAreas() {
        this.calls.push("materialize");
        return { PROVINSI: 1 };
    }

    async finalizeProvince(): Promise<void> {
        this.calls.push("finalize");
    }

    async writeCorrespondences(): Promise<number> {
        this.calls.push("correspond");
        return this.correspondences;
    }

    async archiveActiveVersion(): Promise<WilkerstatVersion | null> {
        this.calls.push("archive");
        return this.active;
    }

    async activateVersion(): Promise<void> {
        this.calls.push("activate");
    }

    async restoreActiveVersion(): Promise<void> {
        this.calls.push("restore");
    }

    async assertSnapshotUsable(): Promise<void> {
        this.calls.push("assert");
    }
}

describe("releaseVersion", () => {
    test("rejects an unknown version before opening a transaction", async () => {
        const repository = new FakeReleaseRepository([]);
        await expect(releaseVersion(repository, "2094.2")).rejects.toMatchObject<AppError>({ code: "NOT_FOUND" });
        expect(repository.calls).toEqual([]);
    });

    test("names the missing imports when a draft is not ready", async () => {
        const repository = new FakeReleaseRepository([version("DRAFT")]);
        await expect(releaseVersion(repository, "2094.2")).rejects.toThrow(/Versi belum siap dirilis: .*belum diimpor/);
        expect(repository.calls).toEqual([]);
    });

    test("rejects a complete non-draft even when nothing else blocks release", async () => {
        const repository = new FakeReleaseRepository([version("ACTIVE")]);
        repository.batches = readyBatches();
        await expect(releaseVersion(repository, "2094.2")).rejects.toThrow(
            "Versi 2094.2 berstatus ACTIVE, bukan DRAFT"
        );
    });

    test("stops before materializing when the import lock is held", async () => {
        const repository = new FakeReleaseRepository([version("DRAFT")]);
        repository.batches = readyBatches();
        repository.locked = false;
        await expect(releaseVersion(repository, "2094.2")).rejects.toThrow(
            "Rilis atau import Wilkerstat lain sedang berjalan"
        );
        expect(repository.calls).toEqual(["transaction"]);
    });

    test("activates a first release without writing correspondence", async () => {
        const repository = new FakeReleaseRepository([version("DRAFT")]);
        repository.batches = readyBatches();
        await expect(releaseVersion(repository, "2094.2")).resolves.toMatchObject({
            versionCode: "2094.2",
            status: "ACTIVE",
            correspondences: 0,
            archivedVersionCode: null,
        });
        expect(repository.calls).toEqual(["transaction", "materialize", "finalize", "archive", "activate"]);
    });

    test("writes correspondence only after an ACTIVE version is archived", async () => {
        const repository = new FakeReleaseRepository([version("DRAFT")]);
        repository.batches = readyBatches();
        repository.active = version("ACTIVE", "ver-old");
        repository.correspondences = 4;
        await expect(releaseVersion(repository, "2094.2")).resolves.toMatchObject({
            correspondences: 4,
            archivedVersionCode: "2094.2",
        });
        expect(repository.calls).toEqual([
            "transaction",
            "materialize",
            "finalize",
            "archive",
            "correspond",
            "activate",
        ]);
    });
});

describe("rollbackVersion", () => {
    test("returns an already ACTIVE version without restoring it", async () => {
        const current = version("ACTIVE");
        const repository = new FakeReleaseRepository([current]);
        await expect(rollbackVersion(repository, "2094.2")).resolves.toBe(current);
        expect(repository.calls).toEqual(["transaction"]);
    });

    test("names DRAFT when that status cannot be restored", async () => {
        const repository = new FakeReleaseRepository([version("DRAFT")]);
        await expect(rollbackVersion(repository, "2094.2")).rejects.toThrow(/DRAFT/);
        expect(repository.calls).not.toContain("restore");
    });

    test("restores an archived snapshot without stamping a new release", async () => {
        const archived = version("ARCHIVED");
        const repository = new FakeReleaseRepository([archived]);
        await expect(rollbackVersion(repository, "2094.2")).resolves.toMatchObject({ status: "ACTIVE" });
        expect(repository.calls).toEqual(["transaction", "assert", "archive", "restore"]);
    });
});
