import {
    BadRequestException,
    Body,
    Controller,
    Delete,
    Get,
    Param,
    Patch,
    Post,
    Query,
    Req,
    Res,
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
import type { Request, Response } from "express";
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

    @IsOptional()
    @IsIn(["new", "append"])
    mode?: "new" | "append";

    @IsOptional()
    @IsString()
    targetDatasetId?: string;
}

class UpdateColumnLabelDto {
    @IsString()
    key: string;

    @IsOptional()
    @IsString()
    label?: string;

    @IsOptional()
    @IsString()
    unit?: string;
}

class UpdateDatasetDto {
    @IsOptional()
    @IsString()
    name?: string;

    @IsOptional()
    @IsString()
    description?: string;

    @IsOptional()
    @IsString()
    source?: string;

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => UpdateColumnLabelDto)
    columns?: UpdateColumnLabelDto[];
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

    @Get("template")
    @UseGuards(ApiKeyGuard)
    async template(
        @Query("version") version: string,
        @Query("level") level: string,
        @Query("parent") parent: string | undefined,
        @Res() res: Response
    ) {
        const { buffer, filename } = await this.thematic.buildTemplate(version, level, parent);
        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        res.send(buffer);
    }

    @Get("datasets")
    @UseGuards(ApiKeyGuard)
    listDatasets(@Query("version") version?: string, @Query("level") level?: string) {
        return this.thematic.listDatasets(version, level);
    }

    @Patch("datasets/:id")
    @UseGuards(JwtGuard)
    updateDataset(@Param("id") id: string, @Body() body: UpdateDatasetDto) {
        return this.thematic.updateDataset(id, body);
    }

    @Delete("datasets/:id")
    @UseGuards(JwtGuard)
    deleteDataset(@Param("id") id: string) {
        return this.thematic.deleteDataset(id);
    }

    @Get("datasets/:id/rows")
    @UseGuards(ApiKeyGuard)
    rows(@Param("id") id: string, @Query("parent") parent?: string) {
        return this.thematic.datasetRows(id, parent);
    }

    @Get("datasets/:id/choropleth")
    @UseGuards(ApiKeyGuard)
    choropleth(@Param("id") id: string, @Query("column") column: string) {
        return this.thematic.choropleth(id, column);
    }

    @Get("master/columns")
    @UseGuards(ApiKeyGuard)
    masterColumns(@Query("level") level: string) {
        return this.thematic.masterColumns(level);
    }

    @Get("master/choropleth")
    @UseGuards(ApiKeyGuard)
    masterChoropleth(
        @Query("version") version: string,
        @Query("level") level: string,
        @Query("column") column: string,
        @Query("parent") parent?: string
    ) {
        return this.thematic.masterChoropleth(version, level, column, parent);
    }
}
