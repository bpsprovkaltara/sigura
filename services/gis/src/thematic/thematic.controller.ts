import {
    BadRequestException,
    Body,
    Controller,
    Get,
    Param,
    Post,
    Query,
    Req,
    UploadedFile,
    UseGuards,
    UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { Type } from "class-transformer";
import {
    IsArray,
    IsIn,
    IsOptional,
    IsString,
    ValidateNested,
} from "class-validator";
import type { Request } from "express";
import { ApiKeyGuard } from "../auth/api-key.guard";
import { JwtGuard } from "../auth/jwt.guard";
import { ThematicService } from "./thematic.service";

class CommitColumnDto {
    @IsString()
    key: string;

    @IsString()
    label: string;

    @IsIn(["number", "string"])
    type: "number" | "string";

    @IsOptional()
    @IsString()
    unit?: string;
}

class CommitThematicDto {
    @IsString()
    name: string;

    @IsOptional()
    @IsString()
    description?: string;

    @IsOptional()
    @IsString()
    source?: string;

    @IsString()
    joinColumn: string;

    @IsString()
    level: string;

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CommitColumnDto)
    columns: CommitColumnDto[];
}

@Controller("thematic")
export class ThematicController {
    constructor(private readonly thematic: ThematicService) {}

    @Post("import")
    @UseGuards(JwtGuard)
    @UseInterceptors(FileInterceptor("file"))
    dryRun(
        @UploadedFile() file: Express.Multer.File | undefined,
        @Body("version") version: string
    ) {
        if (!file) throw new BadRequestException('File "file" (Excel/CSV) wajib diunggah');
        return this.thematic.dryRun(file.buffer, version);
    }

    @Post("import/:id/commit")
    @UseGuards(JwtGuard)
    commit(
        @Param("id") id: string,
        @Body() body: CommitThematicDto,
        @Req() req: Request & { user?: { id?: string; sub?: string } }
    ) {
        const createdById = req.user?.id ?? req.user?.sub ?? "unknown";
        return this.thematic.commit(id, body, createdById);
    }

    @Get("datasets")
    @UseGuards(ApiKeyGuard)
    listDatasets(@Query("version") version?: string, @Query("level") level?: string) {
        return this.thematic.listDatasets(version, level);
    }

    @Get("datasets/:id/choropleth")
    @UseGuards(ApiKeyGuard)
    choropleth(@Param("id") id: string, @Query("column") column: string) {
        return this.thematic.choropleth(id, column);
    }
}
