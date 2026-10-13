import { BadRequestException, ConflictException, Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import type { JsonObject, JsonValue } from "@/core/entities/wilkerstat/types";
import type { PolygonFeature } from "@/core/repositories/wilkerstat-repository";
import { PrismaWilkerstatRepository } from "@/infrastructure/database/repositories/spatial/prisma-wilkerstat-repository";
import { getPolygonPreview, getPolygonStatus, importPolygonPackage } from "@/core/use-cases/wilkerstat/polygon-package";
import { PrismaService } from "../prisma/prisma.service";
import { POLYGON_LAYERS } from "./wilkerstat-datasets";
import { assertPackageBufferLimits } from "./wilkerstat-input-limits";
import { WilkerstatPolygonParser } from "./wilkerstat-polygon.parser";
import { isSlotConflict, UploadedFile } from "./wilkerstat-registry.service";
import { parseVersionCode } from "./wilkerstat-version-code";

export type PolygonPackage = Partial<Record<string, UploadedFile>>;

@Injectable()
export class WilkerstatPolygonService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly parser: WilkerstatPolygonParser
    ) {}

    private repository() {
        return new PrismaWilkerstatRepository(this.prisma);
    }

    async importPackage(rawVersionCode: string, kabCode: string, files: PolygonPackage, userId: string) {
        assertPackageBufferLimits(Object.fromEntries(Object.entries(files).map(([field, file]) => [field, file?.buffer])));

        const version = parseVersionCode(rawVersionCode);
        const layers = [];
        const sources: UploadedFile[] = [];
        for (const spec of POLYGON_LAYERS) {
            const file = files[spec.field];
            if (!file?.buffer?.length) {
                if (spec.required) throw new BadRequestException(`File "${spec.field}" (${spec.label}) wajib diunggah`);
                continue;
            }
            layers.push(this.parser.parse(file.buffer, spec, version, kabCode));
            sources.push(file);
        }

        const features: PolygonFeature[] = layers.flatMap((layer) =>
            layer.features.map((feature) => ({
                layer: layer.layer,
                code: feature.code,
                properties: feature.props as JsonObject,
                geometry: feature.geometry as unknown as JsonValue,
            }))
        );
        const layerStats = Object.fromEntries(
            layers.map((layer) => [layer.layer, { count: layer.features.length, codeSetHash: layer.codeSetHash }])
        );

        try {
            const result = await importPolygonPackage(this.repository(), {
                versionCode: rawVersionCode,
                scopeCode: kabCode,
                importedById: userId,
                features,
                rowCount: features.length,
                codeSetHash: hashLayers(layers),
                stats: { featureCount: features.length, layers: layerStats } as JsonObject,
                sourceFiles: sources.map((file) => ({
                    originalName: file.originalname,
                    mimeType: file.mimetype ?? "application/geo+json",
                    byteSize: file.buffer.length,
                    sha256: createHash("sha256").update(file.buffer).digest("hex"),
                    bytes: new Uint8Array(file.buffer),
                })),
            });
            return { ...result, kabCode: result.scopeCode };
        } catch (error) {
            if (isSlotConflict(error)) {
                throw new ConflictException("Import polygon lain sedang berjalan untuk kabupaten ini");
            }
            throw error;
        }
    }

    packageStatus(rawVersionCode: string, kabCode: string) {
        return getPolygonStatus(this.repository(), rawVersionCode, kabCode);
    }

    preview(rawVersionCode: string, kabCode: string, rawLayer: string) {
        return getPolygonPreview(this.repository(), rawVersionCode, kabCode, rawLayer);
    }
}

function hashLayers(layers: Array<{ layer: string; codeSetHash: string }>): string {
    const hash = createHash("sha256");
    for (const layer of [...layers].sort((left, right) => left.layer.localeCompare(right.layer))) {
        hash.update(`${layer.layer}:${layer.codeSetHash}\n`);
    }
    return hash.digest("hex");
}
