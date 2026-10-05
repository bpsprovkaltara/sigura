import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { WilkerstatVersion } from "@prisma/client";
import {
    evaluateReadiness as evaluateCoreReadiness,
    type BatchFacts,
    type ReadinessSummary,
} from "@/core/services/wilkerstat/evaluate-readiness";
import { parseVersionCode } from "@/core/services/wilkerstat/version-code";
import { PrismaService } from "../prisma/prisma.service";

export type {
    BatchFacts,
    CheckStatus,
    ReadinessCheck,
    ReadinessSummary,
    SlotView,
} from "@/core/services/wilkerstat/evaluate-readiness";

export interface ReadinessReport extends ReadinessSummary {
    version: WilkerstatVersion;
}

/** Adaptor Nest sementara; aturan readiness hanya hidup di core. */
@Injectable()
export class WilkerstatReadinessService {
    constructor(private readonly prisma: PrismaService) {}

    async report(rawVersionCode: string): Promise<ReadinessReport> {
        const code = parseVersionCode(rawVersionCode).code;
        const version = await this.prisma.wilkerstatVersion.findUnique({ where: { code } });
        if (!version) throw new NotFoundException(`Versi ${code} tidak ditemukan`);

        const batches = await this.prisma.wilkerstatImportBatch.findMany({
            where: { versionId: version.id, supersededAt: null },
        });
        return {
            version,
            ...evaluateCoreReadiness(batches as unknown as BatchFacts[], version.status === "DRAFT"),
        };
    }

    async assertReleasable(rawVersionCode: string): Promise<ReadinessReport> {
        const report = await this.report(rawVersionCode);
        if (!report.releasable) {
            throw new ConflictException(
                report.blockers.length > 0
                    ? `Versi belum siap dirilis: ${report.blockers.join("; ")}`
                    : `Versi ${report.version.code} berstatus ${report.version.status}, bukan DRAFT`
            );
        }
        return report;
    }
}

export function evaluateReadiness(batches: BatchFacts[], isDraft: boolean): ReadinessSummary {
    return evaluateCoreReadiness(batches, isDraft);
}
