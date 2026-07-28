import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import { Prisma, WilkerstatPolygonLayer } from "@prisma/client";
import { createHash, randomUUID } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import { REQUIRED_KABUPATEN_CODES, SIMPLIFY_TOLERANCE } from "./levels";
import { POLYGON_LAYERS } from "./wilkerstat-datasets";
import { assertPackageBufferLimits } from "./wilkerstat-input-limits";
import { ParsedPolygonLayer, WilkerstatPolygonParser } from "./wilkerstat-polygon.parser";
import { isSlotConflict, supersedeCurrentBatch, UploadedFile } from "./wilkerstat-registry.service";
import { parseVersionCode } from "./wilkerstat-version-code";

const FEATURE_BATCH_SIZE = 200;
const POLYGON_TRANSACTION_OPTIONS = { maxWait: 15_000, timeout: 10 * 60_000 } as const;

export type PolygonPackage = Partial<Record<string, UploadedFile>>;

interface InvalidFeature {
    layer: WilkerstatPolygonLayer;
    code: string;
}

@Injectable()
export class WilkerstatPolygonService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly parser: WilkerstatPolygonParser
    ) {}

    async importPackage(
        rawVersionCode: string,
        kabCode: string,
        files: PolygonPackage,
        userId: string
    ) {
        const version = parseVersionCode(rawVersionCode);
        assertKabupatenCode(kabCode);
        assertPackageBufferLimits(
            Object.fromEntries(
                Object.entries(files).map(([field, file]) => [field, file?.buffer])
            )
        );

        const layers: ParsedPolygonLayer[] = [];
        const sources: UploadedFile[] = [];
        for (const spec of POLYGON_LAYERS) {
            const file = files[spec.field];
            if (!file?.buffer?.length) {
                if (spec.required) {
                    throw new BadRequestException(`File "${spec.field}" (${spec.label}) wajib diunggah`);
                }
                continue;
            }
            layers.push(this.parser.parse(file.buffer, spec, version, kabCode));
            sources.push(file);
        }

        const featureCount = layers.reduce((total, layer) => total + layer.features.length, 0);
        const layerStats = Object.fromEntries(
            layers.map((layer) => [
                layer.layer,
                { count: layer.features.length, codeSetHash: layer.codeSetHash },
            ])
        );

        return this.prisma
            .$transaction(async (tx) => {
                const record = await tx.wilkerstatVersion.findUnique({ where: { code: version.code } });
                if (!record) {
                    throw new NotFoundException(`Versi ${version.code} belum dibuat`);
                }
                if (record.status !== "DRAFT") {
                    throw new ConflictException(
                        `Versi ${version.code} berstatus ${record.status}, hanya DRAFT yang bisa diimpor`
                    );
                }
                await assertMasterPrerequisites(tx, record.id, version.code);
                await supersedeCurrentBatch(tx, record.id, "POLYGON", kabCode);

                const batch = await tx.wilkerstatImportBatch.create({
                    data: {
                        versionId: record.id,
                        dataset: "POLYGON",
                        scopeCode: kabCode,
                        rowCount: featureCount,
                        // Hash per-layer yang dipakai readiness ada di `stats`;
                        // hash gabungan ini hanya identitas paket.
                        codeSetHash: hashLayers(layers),
                        stats: { featureCount, layers: layerStats } as Prisma.InputJsonValue,
                        importedById: userId,
                    },
                });

                for (const file of sources) {
                    await tx.wilkerstatSourceFile.create({
                        data: {
                            batchId: batch.id,
                            originalName: file.originalname,
                            mimeType: file.mimetype ?? "application/geo+json",
                            byteSize: file.buffer.length,
                            sha256: createHash("sha256").update(file.buffer).digest("hex"),
                            bytes: file.buffer,
                        },
                    });
                }

                for (const layer of layers) {
                    await this.insertFeatures(tx, batch.id, layer);
                }
                await this.assertGeometriesValid(tx, batch.id);

                const stats = {
                    featureCount,
                    layers: layerStats,
                    // Audit, bukan blocker: peta BPS memang menyisakan tumpang
                    // tindih kecil di batas, dan menolaknya akan memblokir rilis
                    // atas cacat yang tidak bisa diperbaiki dari sini.
                    warnings: (await this.countOverlaps(tx, batch.id))
                        .map((entry) => ({
                            kind: `overlap${entry.layer}`,
                            count: Number(entry.pairs),
                            sample: [] as string[],
                        }))
                        .filter((entry) => entry.count > 0),
                };
                await tx.wilkerstatImportBatch.update({
                    where: { id: batch.id },
                    data: { stats: stats as Prisma.InputJsonValue },
                });

                return { batchId: batch.id, versionCode: record.code, kabCode, stats };
            }, POLYGON_TRANSACTION_OPTIONS)
            .catch(rethrowSlotConflict);
    }

    async packageStatus(rawVersionCode: string, kabCode: string) {
        const version = parseVersionCode(rawVersionCode);
        assertKabupatenCode(kabCode);
        const batch = await this.prisma.wilkerstatImportBatch.findFirst({
            where: {
                version: { code: version.code },
                dataset: "POLYGON",
                scopeCode: kabCode,
                supersededAt: null,
            },
            include: { files: { select: { id: true, originalName: true, byteSize: true, sha256: true } } },
        });
        if (!batch) {
            throw new NotFoundException(`Belum ada paket polygon ${kabCode} untuk versi ${version.code}`);
        }
        return batch;
    }

    /** Preview ringan untuk peta admin — geometri disederhanakan on the fly. */
    async preview(rawVersionCode: string, kabCode: string, rawLayer: string) {
        const layer = resolveLayer(rawLayer);
        const batch = await this.packageStatus(rawVersionCode, kabCode);
        const rows = await this.prisma.$queryRaw<Array<{ collection: unknown }>>`
            SELECT jsonb_build_object(
                'type', 'FeatureCollection',
                'features', COALESCE(jsonb_agg(
                    jsonb_build_object(
                        'type', 'Feature',
                        'geometry', ST_AsGeoJSON(
                            ST_SimplifyPreserveTopology(geom, ${SIMPLIFY_TOLERANCE.SUB_SLS})
                        )::jsonb,
                        'properties', jsonb_build_object('code', code)
                    )
                ), '[]'::jsonb)
            ) AS collection
            FROM "WilkerstatPolygonFeature"
            WHERE "batchId" = ${batch.id}
              AND layer = ${layer}::"WilkerstatPolygonLayer"
              AND geom IS NOT NULL`;
        return rows[0]?.collection ?? { type: "FeatureCollection", features: [] };
    }

    private async insertFeatures(
        tx: Prisma.TransactionClient,
        batchId: string,
        layer: ParsedPolygonLayer
    ): Promise<void> {
        const withIds = layer.features.map((feature) => ({ id: randomUUID(), ...feature }));

        for (let offset = 0; offset < withIds.length; offset += FEATURE_BATCH_SIZE) {
            const chunk = withIds.slice(offset, offset + FEATURE_BATCH_SIZE);
            await tx.wilkerstatPolygonFeature.createMany({
                data: chunk.map((feature) => ({
                    id: feature.id,
                    batchId,
                    layer: layer.layer,
                    code: feature.code,
                    props: feature.props,
                })),
            });

            const values = Prisma.join(
                chunk.map(
                    (feature) =>
                        Prisma.sql`(${feature.id}::text, ${JSON.stringify(feature.geometry)}::text)`
                )
            );
            try {
                await tx.$executeRaw`
                    UPDATE "WilkerstatPolygonFeature" feature
                    SET geom = ST_Multi(
                        ST_Force2D(ST_SetSRID(ST_GeomFromGeoJSON(value.geometry_json), 4326))
                    )
                    FROM (VALUES ${values}) AS value(id, geometry_json)
                    WHERE feature.id = value.id`;
            } catch (error) {
                if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2010") {
                    throw new BadRequestException(
                        `Koordinat geometri pada layer ${layer.layer} tidak dapat dibaca PostGIS`
                    );
                }
                throw error;
            }
        }
    }

    /**
     * Geometri invalid menolak seluruh paket. Tidak ada ST_MakeValid: memperbaiki
     * diam-diam berarti merilis batas wilayah yang tidak pernah ditinjau siapa pun.
     */
    private async assertGeometriesValid(
        tx: Prisma.TransactionClient,
        batchId: string
    ): Promise<void> {
        const invalid = await tx.$queryRaw<InvalidFeature[]>`
            SELECT layer, code
            FROM "WilkerstatPolygonFeature"
            WHERE "batchId" = ${batchId}
              AND (
                geom IS NULL
                OR ST_IsEmpty(geom)
                OR ST_SRID(geom) <> 4326
                OR GeometryType(geom) <> 'MULTIPOLYGON'
                OR NOT ST_IsValid(geom)
              )
            ORDER BY layer, code
            LIMIT 5`;
        if (invalid.length > 0) {
            const codes = invalid.map((entry) => `${entry.layer} ${entry.code}`).join(", ");
            throw new BadRequestException(
                `Geometri tidak valid, paket ditolak seluruhnya — perbaiki di sumber: ${codes}`
            );
        }
    }

    private countOverlaps(tx: Prisma.TransactionClient, batchId: string) {
        return tx.$queryRaw<Array<{ layer: WilkerstatPolygonLayer; pairs: bigint }>>`
            SELECT a.layer, count(*) AS pairs
            FROM "WilkerstatPolygonFeature" a
            JOIN "WilkerstatPolygonFeature" b
              ON b."batchId" = a."batchId"
             AND b.layer = a.layer
             AND b.code > a.code
             AND ST_Overlaps(a.geom, b.geom)
            WHERE a."batchId" = ${batchId}
            GROUP BY a.layer`;
    }
}

/**
 * Paket polygon divalidasi terhadap set kode master, jadi masternya harus ada
 * lebih dulu. Ini satu-satunya urutan yang benar-benar wajib — antar master
 * sendiri tidak ada dependensi data.
 */
async function assertMasterPrerequisites(
    tx: Prisma.TransactionClient,
    versionId: string,
    versionCode: string
): Promise<void> {
    const required = ["MSUBSLS", "MBS_BS2020"] as const;
    const present = await tx.wilkerstatImportBatch.findMany({
        where: { versionId, dataset: { in: [...required] }, supersededAt: null },
        select: { dataset: true },
    });
    const missing = required.filter(
        (dataset) => !present.some((batch) => batch.dataset === dataset)
    );
    if (missing.length > 0) {
        throw new ConflictException(
            `Versi ${versionCode} belum punya ${missing.join(" dan ")} — set kodenya dipakai untuk memverifikasi geometri`
        );
    }
}

function assertKabupatenCode(kabCode: string): void {
    if (!REQUIRED_KABUPATEN_CODES.includes(kabCode as (typeof REQUIRED_KABUPATEN_CODES)[number])) {
        throw new BadRequestException(
            `kabCode harus salah satu dari ${REQUIRED_KABUPATEN_CODES.join(", ")}`
        );
    }
}

function resolveLayer(raw: string): WilkerstatPolygonLayer {
    const spec = POLYGON_LAYERS.find(
        (candidate) => candidate.layer.toLowerCase() === String(raw ?? "").trim().toLowerCase()
    );
    if (!spec) {
        throw new BadRequestException(
            `layer harus salah satu dari ${POLYGON_LAYERS.map((entry) => entry.layer).join(", ")}`
        );
    }
    return spec.layer;
}

function hashLayers(layers: ParsedPolygonLayer[]): string {
    const hash = createHash("sha256");
    for (const layer of [...layers].sort((a, b) => a.layer.localeCompare(b.layer))) {
        hash.update(`${layer.layer}:${layer.codeSetHash}\n`);
    }
    return hash.digest("hex");
}

function rethrowSlotConflict(error: unknown): never {
    if (isSlotConflict(error)) {
        throw new ConflictException("Import polygon lain sedang berjalan untuk kabupaten ini");
    }
    throw error;
}
