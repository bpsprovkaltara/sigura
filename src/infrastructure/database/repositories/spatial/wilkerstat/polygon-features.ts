import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { AppError } from "@/core/errors/app-error";
import type { GeoJsonFeatureCollection, WilkerstatPolygonLayer } from "@/core/entities/wilkerstat/types";
import type { PolygonFeature } from "@/core/repositories/wilkerstat-repository";

const FEATURE_BATCH_SIZE = 500;
const PREVIEW_SIMPLIFY_TOLERANCE = 0.0001;

type SpatialClient = Pick<Prisma.TransactionClient, "wilkerstatPolygonFeature" | "$executeRaw" | "$queryRaw">;

export async function savePolygonFeatures(
    client: SpatialClient,
    batchId: string,
    features: PolygonFeature[]
): Promise<void> {
    const withIds = features.map((feature) => ({ id: randomUUID(), ...feature }));
    for (let offset = 0; offset < withIds.length; offset += FEATURE_BATCH_SIZE) {
        const chunk = withIds.slice(offset, offset + FEATURE_BATCH_SIZE);
        await client.wilkerstatPolygonFeature.createMany({
            data: chunk.map((feature) => ({
                id: feature.id,
                batchId,
                layer: feature.layer,
                code: feature.code,
                props: feature.properties as Prisma.InputJsonValue,
            })),
        });
        const values = Prisma.join(
            chunk.map((feature) => Prisma.sql`(${feature.id}::text, ${JSON.stringify(feature.geometry)}::text)`)
        );
        try {
            await client.$executeRaw`
                UPDATE "WilkerstatPolygonFeature" feature
                SET geom = ST_Multi(ST_Force2D(ST_SetSRID(ST_GeomFromGeoJSON(value.geometry_json), 4326)))
                FROM (VALUES ${values}) AS value(id, geometry_json)
                WHERE feature.id = value.id`;
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2010") {
                throw new AppError("VALIDATION", "Koordinat geometri tidak dapat dibaca PostGIS");
            }
            throw error;
        }
    }

    const invalid = await client.$queryRaw<Array<{ layer: string; code: string }>>`
        SELECT layer, code
        FROM "WilkerstatPolygonFeature"
        WHERE "batchId" = ${batchId}
          AND (geom IS NULL OR ST_IsEmpty(geom) OR ST_SRID(geom) <> 4326 OR GeometryType(geom) <> 'MULTIPOLYGON' OR NOT ST_IsValid(geom))
        ORDER BY layer, code
        LIMIT 5`;
    if (invalid.length > 0) {
        throw new AppError(
            "VALIDATION",
            `Geometri tidak valid, paket ditolak seluruhnya — perbaiki di sumber: ${invalid.map((entry) => `${entry.layer} ${entry.code}`).join(", ")}`
        );
    }
}

export async function countPolygonOverlaps(
    client: Pick<Prisma.TransactionClient, "$queryRaw">,
    batchId: string
): Promise<Array<{ layer: WilkerstatPolygonLayer; pairs: number }>> {
    const rows = await client.$queryRaw<Array<{ layer: WilkerstatPolygonLayer; pairs: bigint }>>`
        SELECT a.layer, count(*) AS pairs
        FROM "WilkerstatPolygonFeature" a
        JOIN "WilkerstatPolygonFeature" b
          ON b."batchId" = a."batchId"
         AND b.layer = a.layer
         AND b.code > a.code
         AND ST_Overlaps(a.geom, b.geom)
        WHERE a."batchId" = ${batchId}
        GROUP BY a.layer`;
    return rows.map((row) => ({ layer: row.layer, pairs: Number(row.pairs) }));
}

export async function polygonPreview(
    client: Pick<Prisma.TransactionClient, "$queryRaw">,
    batchId: string,
    layer: WilkerstatPolygonLayer
): Promise<GeoJsonFeatureCollection> {
    const rows = await client.$queryRaw<Array<{ collection: unknown }>>`
        SELECT jsonb_build_object(
            'type', 'FeatureCollection',
            'features', COALESCE(jsonb_agg(jsonb_build_object(
                'type', 'Feature',
                'geometry', ST_AsGeoJSON(ST_SimplifyPreserveTopology(geom, ${PREVIEW_SIMPLIFY_TOLERANCE}))::jsonb,
                'properties', jsonb_build_object('code', code)
            )), '[]'::jsonb)
        ) AS collection
        FROM "WilkerstatPolygonFeature"
        WHERE "batchId" = ${batchId}
          AND layer = ${layer}::"WilkerstatPolygonLayer"
          AND geom IS NOT NULL`;
    return (rows[0]?.collection as GeoJsonFeatureCollection | undefined) ?? { type: "FeatureCollection", features: [] };
}
