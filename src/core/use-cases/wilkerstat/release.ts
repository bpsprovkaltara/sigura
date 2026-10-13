import { AppError } from "@/core/errors/app-error";
import type { WilkerstatReleaseResult } from "@/core/entities/wilkerstat/types";
import type { WilkerstatRepository, WilkerstatVersion } from "@/core/repositories/wilkerstat-repository";
import { evaluateReadiness } from "@/core/services/wilkerstat/evaluate-readiness";
import { projectAreas } from "@/core/services/wilkerstat/project-areas";
import { parseVersionCode } from "@/core/services/wilkerstat/version-code";

export type ReleaseRepository = Pick<
    WilkerstatRepository,
    | "transaction"
    | "tryAcquireLock"
    | "findVersionByCode"
    | "listReadinessBatches"
    | "listCurrentMasterRows"
    | "materializeAreas"
    | "finalizeProvince"
    | "writeCorrespondences"
    | "archiveActiveVersion"
    | "activateVersion"
    | "restoreActiveVersion"
    | "assertSnapshotUsable"
>;

const BUSY = "Rilis atau import Wilkerstat lain sedang berjalan";

export async function releaseVersion(repository: ReleaseRepository, rawCode: string): Promise<WilkerstatReleaseResult> {
    const version = parseVersionCode(rawCode);
    const record = await repository.findVersionByCode(version.code);
    if (!record) throw new AppError("NOT_FOUND", `Versi ${version.code} tidak ditemukan`);

    const summary = evaluateReadiness(
        await repository.listReadinessBatches(record.id),
        record.status === "DRAFT"
    );
    if (!summary.releasable) {
        throw new AppError(
            "CONFLICT",
            summary.blockers.length > 0
                ? `Versi belum siap dirilis: ${summary.blockers.join("; ")}`
                : `Versi ${record.code} berstatus ${record.status}, bukan DRAFT`
        );
    }

    return repository.transaction(async (tx) => {
        if (!(await repository.tryAcquireLock(tx))) throw new AppError("CONFLICT", BUSY);
        const [subSls, desa] = await Promise.all([
            repository.listCurrentMasterRows(record.id, "MSUBSLS", tx),
            repository.listCurrentMasterRows(record.id, "MFD", tx),
        ]);
        const areaCounts = await repository.materializeAreas(
            { versionId: record.id, areas: projectAreas(subSls, desa) },
            tx
        );
        await repository.finalizeProvince(record.id, tx);
        const archived = await repository.archiveActiveVersion(tx);
        const correspondences = archived
            ? await repository.writeCorrespondences(
                  { versionId: record.id, versionCode: record.code, fromVersionId: archived.id },
                  tx
              )
            : 0;
        await repository.activateVersion(record.id, tx);
        return {
            versionCode: record.code,
            status: "ACTIVE" as const,
            areaCounts,
            correspondences,
            archivedVersionCode: archived?.code ?? null,
        };
    });
}

export async function rollbackVersion(repository: ReleaseRepository, rawCode: string): Promise<WilkerstatVersion> {
    const code = parseVersionCode(rawCode).code;
    return repository.transaction(async (tx) => {
        if (!(await repository.tryAcquireLock(tx))) throw new AppError("CONFLICT", BUSY);
        const target = await repository.findVersionByCode(code, tx);
        if (!target) throw new AppError("NOT_FOUND", `Versi ${code} tidak ditemukan`);
        if (target.status === "ACTIVE") return target;
        if (target.status !== "ARCHIVED") {
            throw new AppError(
                "CONFLICT",
                `Versi ${code} berstatus ${target.status}, hanya versi ARCHIVED yang bisa diaktifkan kembali`
            );
        }
        await repository.assertSnapshotUsable(target.id, code, target.legacy, tx);
        await repository.archiveActiveVersion(tx);
        await repository.restoreActiveVersion(target.id, tx);
        return { ...target, status: "ACTIVE" as const };
    });
}
