import {
    Body,
    Controller,
    Get,
    Param,
    Post,
    Query,
    Req,
    Res,
    UploadedFile,
    UploadedFiles,
    UseGuards,
    UseInterceptors,
} from "@nestjs/common";
import { FileFieldsInterceptor, FileInterceptor } from "@nestjs/platform-express";
import { IsString, Matches } from "class-validator";
import type { Request, Response } from "express";
import { ApiKeyGuard } from "../auth/api-key.guard";
import { JwtGuard } from "../auth/jwt.guard";
import { POLYGON_LAYERS } from "./wilkerstat-datasets";
import { MAX_IMPORT_FILE_BYTES } from "./wilkerstat-input-limits";
import { WilkerstatPolygonService } from "./wilkerstat-polygon.service";
import { WilkerstatReadinessService } from "./wilkerstat-readiness.service";
import { WilkerstatReleaseService } from "./wilkerstat-release.service";
import type { MasterRowQuery } from "./wilkerstat-registry.service";
import { WilkerstatRegistryService } from "./wilkerstat-registry.service";
import { WilkerstatVersionService } from "./wilkerstat-version.service";

class CreateVersionDto {
    @IsString()
    @Matches(/^\d{4}[._][12]$/, {
        message: 'code harus berformat "TAHUN.SEMESTER", mis. "2025.2"',
    })
    code: string;
}

function actorId(req: Request): string {
    return (req as Request & { user?: { id?: string } }).user?.id ?? "unknown";
}

@Controller()
export class WilkerstatController {
    constructor(
        private readonly versions: WilkerstatVersionService,
        private readonly registry: WilkerstatRegistryService,
        private readonly readiness: WilkerstatReadinessService,
        private readonly polygons: WilkerstatPolygonService,
        private readonly releases: WilkerstatReleaseService
    ) {}

    @Get("versions")
    @UseGuards(ApiKeyGuard)
    listVersions() {
        return this.versions.listVersions();
    }

    @Post("wilkerstat/versions")
    @UseGuards(JwtGuard)
    createVersion(@Body() body: CreateVersionDto) {
        return this.versions.createVersion(body.code);
    }

    @Get("wilkerstat/versions/:code")
    @UseGuards(JwtGuard)
    versionDetail(@Param("code") code: string) {
        return this.readiness.report(code);
    }

    @Post("wilkerstat/versions/:code/cancel")
    @UseGuards(JwtGuard)
    cancelVersion(@Param("code") code: string) {
        return this.versions.cancelVersion(code);
    }

    @Post("wilkerstat/versions/:code/release")
    @UseGuards(JwtGuard)
    release(@Param("code") code: string) {
        return this.releases.release(code);
    }

    @Post("wilkerstat/versions/:code/rollback")
    @UseGuards(JwtGuard)
    rollback(@Param("code") code: string) {
        return this.releases.rollback(code);
    }

    @Post("wilkerstat/versions/:code/masters/:dataset")
    @UseGuards(JwtGuard)
    @UseInterceptors(
        FileInterceptor("file", {
            limits: { fileSize: MAX_IMPORT_FILE_BYTES, files: 1, fields: 0, parts: 2 },
        })
    )
    importMaster(
        @Param("code") code: string,
        @Param("dataset") dataset: string,
        @UploadedFile() file: Express.Multer.File | undefined,
        @Req() req: Request
    ) {
        return this.registry.importMaster(code, dataset, file, actorId(req));
    }

    @Get("wilkerstat/versions/:code/masters/:dataset")
    @UseGuards(JwtGuard)
    listMasterRows(
        @Param("code") code: string,
        @Param("dataset") dataset: string,
        @Query() query: MasterRowQuery
    ) {
        return this.registry.listRows(code, dataset, query);
    }

    @Get("wilkerstat/versions/:code/masters/:dataset/batches")
    @UseGuards(JwtGuard)
    listMasterBatches(@Param("code") code: string, @Param("dataset") dataset: string) {
        return this.registry.listBatches(code, dataset);
    }

    @Post("wilkerstat/versions/:code/polygon/:kabCode")
    @UseGuards(JwtGuard)
    @UseInterceptors(
        FileFieldsInterceptor(
            POLYGON_LAYERS.map((layer) => ({ name: layer.field, maxCount: 1 })),
            {
                limits: {
                    fileSize: MAX_IMPORT_FILE_BYTES,
                    files: POLYGON_LAYERS.length,
                    fields: 0,
                    parts: POLYGON_LAYERS.length + 1,
                },
            }
        )
    )
    importPolygon(
        @Param("code") code: string,
        @Param("kabCode") kabCode: string,
        @UploadedFiles() files: Record<string, Express.Multer.File[] | undefined> | undefined,
        @Req() req: Request
    ) {
        const single = Object.fromEntries(
            POLYGON_LAYERS.map((layer) => [layer.field, files?.[layer.field]?.[0]])
        );
        return this.polygons.importPackage(code, kabCode, single, actorId(req));
    }

    @Get("wilkerstat/versions/:code/polygon/:kabCode")
    @UseGuards(JwtGuard)
    polygonStatus(@Param("code") code: string, @Param("kabCode") kabCode: string) {
        return this.polygons.packageStatus(code, kabCode);
    }

    @Get("wilkerstat/versions/:code/polygon/:kabCode/preview")
    @UseGuards(JwtGuard)
    polygonPreview(
        @Param("code") code: string,
        @Param("kabCode") kabCode: string,
        @Query("layer") layer: string
    ) {
        return this.polygons.preview(code, kabCode, layer ?? "SUB_SLS");
    }

    @Get("wilkerstat/batches/:batchId/files/:fileId")
    @UseGuards(JwtGuard)
    async downloadSourceFile(
        @Param("batchId") batchId: string,
        @Param("fileId") fileId: string,
        @Res() res: Response
    ) {
        const file = await this.registry.downloadFile(batchId, fileId);
        res.setHeader("Content-Type", file.mimeType);
        res.setHeader("Content-Length", String(file.bytes.length));
        res.setHeader("Content-Disposition", `attachment; filename="${file.fileName}"`);
        res.send(file.bytes);
    }
}
