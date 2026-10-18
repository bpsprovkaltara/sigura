import { Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import {
    WilkerstatMasterParser as CoreWilkerstatMasterParser,
    type ParsedMasterFile as CoreParsedMasterFile,
} from "@/infrastructure/import/wilkerstat/master-parser";
import type { MasterDatasetSpec } from "./wilkerstat-datasets";
import type { WilkerstatVersionCode } from "./wilkerstat-version-code";

export interface ParsedMasterFile extends Omit<CoreParsedMasterFile, "rows" | "stats"> {
    rows: Array<Omit<CoreParsedMasterFile["rows"][number], "data"> & { data: Prisma.InputJsonValue }>;
    stats: Prisma.InputJsonValue;
}

/** Nest adapter; all parsing and validation live in the framework-neutral parser. */
@Injectable()
export class WilkerstatMasterParser {
    private readonly parser = new CoreWilkerstatMasterParser();

    parse(buffer: Buffer, spec: MasterDatasetSpec, version: WilkerstatVersionCode): ParsedMasterFile {
        return this.parser.parse(buffer, spec, version) as unknown as ParsedMasterFile;
    }
}
