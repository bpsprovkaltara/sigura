import {
    BadRequestException,
    Body,
    Controller,
    Get,
    Param,
    Post,
    UploadedFiles,
    UseGuards,
    UseInterceptors,
} from "@nestjs/common";
import { FileFieldsInterceptor } from "@nestjs/platform-express";
import { IsString, Matches } from "class-validator";
import { JwtGuard } from "../auth/jwt.guard";
import { ApiKeyGuard } from "../auth/api-key.guard";
import { WilkerstatService } from "./wilkerstat.service";

class ImportWilkerstatDto {
    @IsString()
    @Matches(/^\d{4}\.[12]$/, { message: 'code harus berformat "TAHUN.SEMESTER", mis. "2024.1"' })
    code: string;
}

@Controller()
export class WilkerstatController {
    constructor(private readonly wilkerstat: WilkerstatService) {}

    @Get("versions")
    @UseGuards(ApiKeyGuard)
    listVersions() {
        return this.wilkerstat.listVersions();
    }

    @Post("wilkerstat/import")
    @UseGuards(JwtGuard)
    @UseInterceptors(
        FileFieldsInterceptor([
            { name: "dump", maxCount: 1 },
            { name: "bridge", maxCount: 1 },
        ])
    )
    import(
        @UploadedFiles()
        files: { dump?: Express.Multer.File[]; bridge?: Express.Multer.File[] },
        @Body() body: ImportWilkerstatDto
    ) {
        const dump = files?.dump?.[0];
        if (!dump) throw new BadRequestException('File "dump" (GeoJSON) wajib diunggah');
        return this.wilkerstat.import({
            code: body.code,
            dump: dump.buffer,
            bridge: files?.bridge?.[0]?.buffer,
            sourceFile: dump.originalname,
        });
    }

    @Post("wilkerstat/import/:id/activate")
    @UseGuards(JwtGuard)
    activate(@Param("id") id: string) {
        return this.wilkerstat.activate(id);
    }
}
