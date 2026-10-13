import { Injectable } from "@nestjs/common";
import { PrismaWilkerstatRepository } from "@/infrastructure/database/repositories/spatial/prisma-wilkerstat-repository";
import { releaseVersion, rollbackVersion } from "@/core/use-cases/wilkerstat/release";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class WilkerstatReleaseService {
    constructor(private readonly prisma: PrismaService) {}

    private repository() {
        return new PrismaWilkerstatRepository(this.prisma);
    }

    release(rawVersionCode: string) {
        return releaseVersion(this.repository(), rawVersionCode);
    }

    rollback(rawVersionCode: string) {
        return rollbackVersion(this.repository(), rawVersionCode);
    }
}
