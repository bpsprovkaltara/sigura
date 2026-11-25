import { Injectable } from "@nestjs/common";
import { PrismaWilkerstatRepository } from "@/infrastructure/database/repositories/spatial/prisma-wilkerstat-repository";
import {
    evaluateReadiness as evaluateCoreReadiness,
    type BatchFacts,
    type ReadinessSummary,
} from "@/core/services/wilkerstat/evaluate-readiness";
import {
    reportReadiness,
    type ReadinessReport,
} from "@/core/use-cases/wilkerstat/readiness";
import { PrismaService } from "../prisma/prisma.service";

export type {
    BatchFacts,
    CheckStatus,
    ReadinessCheck,
    ReadinessSummary,
    SlotView,
} from "@/core/services/wilkerstat/evaluate-readiness";

export type { ReadinessReport };

/** Adaptor Nest sementara; aturan readiness hanya hidup di core. */
@Injectable()
export class WilkerstatReadinessService {
    constructor(private readonly prisma: PrismaService) {}

    private repository() {
        return new PrismaWilkerstatRepository(this.prisma);
    }

    report(rawVersionCode: string): Promise<ReadinessReport> {
        return reportReadiness(this.repository(), rawVersionCode);
    }
}

export function evaluateReadiness(batches: BatchFacts[], isDraft: boolean): ReadinessSummary {
    return evaluateCoreReadiness(batches, isDraft);
}
