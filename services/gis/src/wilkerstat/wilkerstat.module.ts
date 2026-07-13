import { Module } from "@nestjs/common";
import { WilkerstatController } from "./wilkerstat.controller";
import { WilkerstatService } from "./wilkerstat.service";

@Module({
    controllers: [WilkerstatController],
    providers: [WilkerstatService],
})
export class WilkerstatModule {}
