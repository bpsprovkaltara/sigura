import { describe, expect, test } from "bun:test";
import { AppError } from "@/core/errors/app-error";
import type {
    NewWilkerstatVersion,
    WilkerstatRepository,
    WilkerstatTransaction,
    WilkerstatVersion,
} from "@/core/repositories/wilkerstat-repository";
import { cancelVersion, createVersion, listVersions } from "./version-lifecycle";

class FakeWilkerstatRepository implements Pick<WilkerstatRepository, "listVersions" | "findVersionByCode" | "findOpenDraft" | "createVersion" | "transaction" | "cancelVersion"> {
    readonly versions: WilkerstatVersion[] = [];

    async transaction<T>(work: (tx: WilkerstatTransaction) => Promise<T>): Promise<T> {
        return work({} as WilkerstatTransaction);
    }

    async listVersions(): Promise<WilkerstatVersion[]> {
        return this.versions;
    }

    async findVersionByCode(code: string): Promise<WilkerstatVersion | null> {
        return this.versions.find((version) => version.code === code) ?? null;
    }

    async findOpenDraft(): Promise<WilkerstatVersion | null> {
        return this.versions.find((version) => version.status === "DRAFT") ?? null;
    }

    async createVersion(input: NewWilkerstatVersion): Promise<WilkerstatVersion> {
        const version: WilkerstatVersion = { id: `version-${this.versions.length + 1}`, status: "DRAFT", legacy: false, importedAt: null, ...input };
        this.versions.push(version);
        return version;
    }

    async cancelVersion(versionId: string): Promise<WilkerstatVersion> {
        const version = this.versions.find((candidate) => candidate.id === versionId)!;
        version.status = "CANCELLED";
        return version;
    }
}

describe("Wilkerstat version lifecycle", () => {
    test("membuat draft dari kode semester yang dinormalisasi", async () => {
        const repository = new FakeWilkerstatRepository();

        await expect(createVersion(repository, "2025_2")).resolves.toMatchObject({
            code: "2025.2",
            year: 2025,
            semester: 2,
            status: "DRAFT",
        });
    });

    test("menolak pembuatan ketika draft lain masih terbuka", async () => {
        const repository = new FakeWilkerstatRepository();
        await createVersion(repository, "2025.1");

        await expect(createVersion(repository, "2025.2")).rejects.toMatchObject<AppError>({
            code: "CONFLICT",
        });
    });

    test("menolak kode yang pernah dipakai meski versi lama tidak lagi draft", async () => {
        const repository = new FakeWilkerstatRepository();
        repository.versions.push({
            id: "archived-1",
            code: "2025.2",
            year: 2025,
            semester: 2,
            status: "ARCHIVED",
            legacy: false,
            importedAt: new Date(),
        });

        await expect(createVersion(repository, "2025.2")).rejects.toMatchObject<AppError>({ code: "CONFLICT" });
    });

    test("membatalkan hanya versi draft", async () => {
        const repository = new FakeWilkerstatRepository();
        await createVersion(repository, "2025.1");

        await expect(cancelVersion(repository, "2025.1")).resolves.toMatchObject({ status: "CANCELLED" });
    });

    test("menolak pembatalan untuk kode yang tidak ada", async () => {
        const repository = new FakeWilkerstatRepository();

        await expect(cancelVersion(repository, "2025.1")).rejects.toMatchObject<AppError>({ code: "NOT_FOUND" });
    });

    test("mendaftar versi dari repository", async () => {
        const repository = new FakeWilkerstatRepository();
        await createVersion(repository, "2025.1");

        await expect(listVersions(repository)).resolves.toMatchObject([{ code: "2025.1" }]);
    });
});
