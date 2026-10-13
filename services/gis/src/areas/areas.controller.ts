import { Controller, Get, Query, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import { parseAreaPageQuery, parseAreaQuery, toSearchParams } from "@/shared/contracts/gis/endpoint-manifest";
import { ApiKeyGuard } from "../auth/api-key.guard";
import { AreasService } from "./areas.service";

@Controller("areas")
@UseGuards(ApiKeyGuard)
export class AreasController {
    constructor(private readonly areas: AreasService) {}

    @Get()
    list(
        @Query("version") version: string,
        @Query("level") level: string,
        @Query("parent") parent?: string
    ) {
        const parsed = parseAreaQuery(toSearchParams({ version, level, parent }));
        return this.areas.list(parsed.version, parsed.level, parsed.parentCode);
    }

    /** Filter+paginate untuk datatable master — /wilkerstat/master. */
    @Get("list")
    paginated(
        @Query("version") version: string,
        @Query("level") level?: string,
        @Query("parent") parent?: string,
        @Query("q") q?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string
    ) {
        const parsed = parseAreaPageQuery(
            toSearchParams({ version, level, parent, q, page, pageSize })
        );
        return this.areas.listPaginated({
            version: parsed.version,
            level: parsed.level,
            parent: parsed.parentCode,
            q: parsed.q,
            page: parsed.page,
            pageSize: parsed.pageSize,
        });
    }

    @Get("geojson")
    async geojson(
        @Query("version") version: string,
        @Query("level") level: string,
        @Query("parent") parent?: string,
        @Res({ passthrough: true }) res?: Response
    ) {
        const parsed = parseAreaQuery(toSearchParams({ version, level, parent }));
        const { fc, cacheable } = await this.areas.geojson(
            parsed.version,
            parsed.level,
            parsed.parentCode
        );
        // Versi final immutable → cache setahun; DRAFT bisa di-reimport → no-store
        res?.setHeader(
            "Cache-Control",
            cacheable ? "public, max-age=31536000, immutable" : "no-store"
        );
        return fc;
    }
}
