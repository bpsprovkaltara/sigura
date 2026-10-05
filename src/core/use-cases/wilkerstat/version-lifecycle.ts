import { AppError } from "@/core/errors/app-error";
import type { WilkerstatRepository } from "@/core/repositories/wilkerstat-repository";
import { parseVersionCode } from "@/core/services/wilkerstat/version-code";

export type VersionLifecycleRepository = Pick<
    WilkerstatRepository,
    "listVersions" | "findVersionByCode" | "findOpenDraft" | "createVersion" | "transaction" | "cancelVersion"
>;

export function listVersions(repository: VersionLifecycleRepository) {
    return repository.listVersions();
}

export async function createVersion(repository: VersionLifecycleRepository, rawCode: string) {
    const version = parseVersionCode(rawCode);
    const existing = await repository.findVersionByCode(version.code);
    if (existing) {
        throw new AppError("CONFLICT", `Versi ${version.code} sudah ada dengan status ${existing.status}`);
    }

    const openDraft = await repository.findOpenDraft();
    if (openDraft) {
        throw new AppError(
            "CONFLICT",
            `Versi ${openDraft.code} masih DRAFT — rilis atau batalkan dulu sebelum membuat versi baru`
        );
    }

    return repository.createVersion(version);
}

export async function cancelVersion(repository: VersionLifecycleRepository, rawCode: string) {
    const version = parseVersionCode(rawCode);
    const record = await repository.findVersionByCode(version.code);
    if (!record) {
        throw new AppError("NOT_FOUND", `Versi ${version.code} tidak ditemukan`);
    }
    if (record.status !== "DRAFT") {
        throw new AppError("CONFLICT", `Versi ${version.code} berstatus ${record.status}, hanya DRAFT yang bisa dibatalkan`);
    }

    return repository.transaction((tx) => repository.cancelVersion(record.id, tx));
}
