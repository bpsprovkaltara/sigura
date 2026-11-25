import { AppError } from "@/core/errors/app-error";
import type { WilkerstatRepository, WilkerstatVersion } from "@/core/repositories/wilkerstat-repository";
import { evaluateReadiness, type ReadinessSummary } from "@/core/services/wilkerstat/evaluate-readiness";
import { parseVersionCode } from "@/core/services/wilkerstat/version-code";

export type ReadinessRepository = Pick<WilkerstatRepository, "findVersionByCode" | "listReadinessBatches">;

export interface ReadinessReport extends ReadinessSummary {
    version: WilkerstatVersion;
}

export async function reportReadiness(repository: ReadinessRepository, rawCode: string): Promise<ReadinessReport> {
    const code = parseVersionCode(rawCode).code;
    const version = await repository.findVersionByCode(code);
    if (!version) throw new AppError("NOT_FOUND", `Versi ${code} tidak ditemukan`);
    const batches = await repository.listReadinessBatches(version.id);
    return { version, ...evaluateReadiness(batches, version.status === "DRAFT") };
}
