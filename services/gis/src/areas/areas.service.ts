import { BadRequestException, Injectable } from "@nestjs/common";
import { AREA_LEVELS, type AreaLevel } from "@/core/entities/area";
import { AppError } from "@/core/errors/app-error";
import { getAreaGeojson } from "@/core/use-cases/areas/get-area-geojson";
import { listAreas } from "@/core/use-cases/areas/list-areas";
import { listAreasPage } from "@/core/use-cases/areas/list-areas-page";
import { PrismaAreaRepository } from "@/infrastructure/database/repositories/spatial/prisma-area-repository";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class AreasService {
    constructor(private readonly prisma: PrismaService) {}

    private repository() {
        return new PrismaAreaRepository(this.prisma);
    }

    list(versionCode: string, level: string, parent?: string) {
        this.requireVersion(versionCode);
        return listAreas(this.repository(), {
            version: versionCode,
            level: this.requireLevel(level),
            parentCode: parent,
        });
    }

    listPaginated(params: {
        version: string;
        level?: string;
        parent?: string;
        q?: string;
        page: number;
        pageSize: number;
    }) {
        this.requireVersion(params.version);
        return listAreasPage(this.repository(), {
            version: params.version,
            level: params.level ? this.requireLevel(params.level) : undefined,
            parentCode: params.parent,
            q: params.q,
            page: params.page,
            pageSize: params.pageSize,
        });
    }

    async geojson(versionCode: string, level: string, parent?: string) {
        this.requireVersion(versionCode);
        const result = await getAreaGeojson(this.repository(), {
            version: versionCode,
            level: this.requireLevel(level),
            parentCode: parent,
        });
        return { fc: result.featureCollection, cacheable: result.cacheable };
    }

    private requireVersion(versionCode: string) {
        if (!versionCode) throw new BadRequestException("Query param 'version' wajib diisi");
    }

    private requireLevel(level: string): AreaLevel {
        if (!AREA_LEVELS.includes(level as AreaLevel)) {
            throw new AppError("VALIDATION", `Level tidak valid: ${level}`);
        }
        return level as AreaLevel;
    }
}
