import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaWilkerstatRepository } from "@/infrastructure/database/repositories/spatial/prisma-wilkerstat-repository";
import type { WilkerstatVersion } from "@/core/repositories/wilkerstat-repository";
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

    private repository() {
        return new PrismaWilkerstatRepository(this.prisma);
    }

    async report(rawVersionCode: string): Promise<ReadinessReport> {
        const code = parseVersionCode(rawVersionCode).code;
        const version = await this.repository().findVersionByCode(code);
        if (!version) throw new NotFoundException(`Versi ${code} tidak ditemukan`);

        const batches = await this.repository().listReadinessBatches(version.id);
        return { version, ...evaluateCoreReadiness(batches, version.status === "DRAFT") };
    }
}

export function evaluateReadiness(batches: BatchFacts[], isDraft: boolean): ReadinessSummary {
    return evaluateCoreReadiness(batches, isDraft);
}
