import { Controller, Get, Query, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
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
        return this.areas.list(version, level, parent);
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
        return this.areas.listPaginated({
            version,
            level,
            parent,
            q,
            page: Number(page) || 1,
            pageSize: Number(pageSize) || 50,
        });
    }

    @Get("geojson")
    async geojson(
        @Query("version") version: string,
        @Query("level") level: string,
        @Query("parent") parent?: string,
        @Res({ passthrough: true }) res?: Response
    ) {
        const { fc, cacheable } = await this.areas.geojson(version, level, parent);
        // Versi final immutable → cache setahun; DRAFT bisa di-reimport → no-store
        res?.setHeader(
            "Cache-Control",
            cacheable ? "public, max-age=31536000, immutable" : "no-store"
        );
        return fc;
    }
}
