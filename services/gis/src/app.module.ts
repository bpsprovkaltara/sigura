import { Module } from "@nestjs/common";
import { PrismaModule } from "./prisma/prisma.module";
import { WilkerstatModule } from "./wilkerstat/wilkerstat.module";
import { AreasModule } from "./areas/areas.module";
import { ThematicModule } from "./thematic/thematic.module";

@Module({
    imports: [PrismaModule, WilkerstatModule, AreasModule, ThematicModule],
})
export class AppModule {}
