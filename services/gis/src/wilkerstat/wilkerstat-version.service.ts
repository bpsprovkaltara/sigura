import { Injectable } from "@nestjs/common";
import { PrismaWilkerstatRepository } from "@/infrastructure/database/repositories/spatial/prisma-wilkerstat-repository";
import { cancelVersion, createVersion, listVersions } from "@/core/use-cases/wilkerstat/version-lifecycle";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class WilkerstatVersionService {
    constructor(private readonly prisma: PrismaService) {}

    private repository() {
        return new PrismaWilkerstatRepository(this.prisma);
    }

    listVersions() {
        return listVersions(this.repository());
    }

    createVersion(rawCode: string) {
        return createVersion(this.repository(), rawCode);
    }

    cancelVersion(rawCode: string) {
        return cancelVersion(this.repository(), rawCode);
    }
}
