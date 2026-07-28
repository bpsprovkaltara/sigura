import { Module } from "@nestjs/common";
import { WilkerstatController } from "./wilkerstat.controller";
import { WilkerstatMasterParser } from "./wilkerstat-master.parser";
import { WilkerstatPolygonParser } from "./wilkerstat-polygon.parser";
import { WilkerstatPolygonService } from "./wilkerstat-polygon.service";
import { WilkerstatReadinessService } from "./wilkerstat-readiness.service";
import { WilkerstatRegistryService } from "./wilkerstat-registry.service";
import { WilkerstatReleaseService } from "./wilkerstat-release.service";
import { WilkerstatStagingRepository } from "./wilkerstat-staging.repository";
import { WilkerstatVersionService } from "./wilkerstat-version.service";

@Module({
    controllers: [WilkerstatController],
    providers: [
        WilkerstatMasterParser,
        WilkerstatPolygonParser,
        WilkerstatPolygonService,
        WilkerstatReadinessService,
        WilkerstatRegistryService,
        WilkerstatReleaseService,
        WilkerstatStagingRepository,
        WilkerstatVersionService,
    ],
})
export class WilkerstatModule {}
