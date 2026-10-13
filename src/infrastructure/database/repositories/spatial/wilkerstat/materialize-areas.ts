import { randomUUID } from "node:crypto";
import { AreaLevel, Prisma } from "@prisma/client";
import { AppError } from "@/core/errors/app-error";
import { SIMPLIFY_TOLERANCE } from "@/core/entities/wilkerstat/levels";
import type { ProjectedWilkerstatArea } from "@/core/entities/wilkerstat/types";

const BATCH_SIZE = 500;
const DISSOLVE_LEVELS: Array<{ level: AreaLevel; codeLength: number }> = [
    { level: "SLS", codeLength: 14 },
    { level: "DESA", codeLength: 10 },
    { level: "KECAMATAN", codeLength: 7 },
    { level: "KABUPATEN", codeLength: 4 },
];

export async function materializeAreas(
    tx: Prisma.TransactionClient,
    versionId: string,
    areas: ProjectedWilkerstatArea[]
): Promise<Record<string, number>> {
    const importId = randomUUID();
    await insertStageRows(tx, importId, versionId, areas);
    await copyLeafGeometries(tx, importId, versionId);
    await assertLeafGeometries(tx, importId);
    await dissolveParents(tx, importId);
    await simplifyGeometries(tx, importId);
    await assertAllGeometriesValid(tx, importId);
    await swapVersion(tx, importId, versionId);

    const counts = await tx.area.groupBy({ by: ["level"], where: { versionId }, _count: true });
    await tx.wilkerstatAreaStage.deleteMany({ where: { importId } });
    return Object.fromEntries(counts.map((entry) => [entry.level, entry._count]));
}

async function insertStageRows(
    tx: Prisma.TransactionClient,
    importId: string,
    versionId: string,
    areas: ProjectedWilkerstatArea[]
): Promise<void> {
    for (let offset = 0; offset < areas.length; offset += BATCH_SIZE) {
        await tx.wilkerstatAreaStage.createMany({
            data: areas.slice(offset, offset + BATCH_SIZE).map((area) => ({
                importId,
                versionId,
                kabCode: area.code.slice(0, 4),
                level: area.level,
                code: area.code,
                parentCode: area.parentCode,
                name: area.name,
                attrs: area.attrs as Prisma.InputJsonValue | undefined,
            })),
        });
    }
}

async function copyLeafGeometries(tx: Prisma.TransactionClient, importId: string, versionId: string): Promise<void> {
    await tx.$executeRaw`
        UPDATE "WilkerstatAreaStage" stage
        SET geom = feature.geom
        FROM "WilkerstatPolygonFeature" feature
        JOIN "WilkerstatImportBatch" batch ON batch.id = feature."batchId"
        WHERE stage."importId" = ${importId}
          AND stage.level = 'SUB_SLS'::"AreaLevel"
          AND stage.code = feature.code
          AND feature.layer = 'SUB_SLS'::"WilkerstatPolygonLayer"
          AND batch."versionId" = ${versionId}
          AND batch.dataset = 'POLYGON'::"WilkerstatDataset"
          AND batch."supersededAt" IS NULL`;
}

async function assertLeafGeometries(tx: Prisma.TransactionClient, importId: string): Promise<void> {
    const invalid = await tx.$queryRaw<Array<{ code: string }>>`
        SELECT code
        FROM "WilkerstatAreaStage"
        WHERE "importId" = ${importId}
          AND level = 'SUB_SLS'::"AreaLevel"
          AND (geom IS NULL OR ST_IsEmpty(geom) OR ST_SRID(geom) <> 4326 OR NOT ST_IsValid(geom))
        ORDER BY code
        LIMIT 1`;
    if (invalid[0]) {
        throw new AppError("VALIDATION", `Geometri SUB_SLS "${invalid[0].code}" tidak valid atau tidak ada`);
    }
}

async function dissolveParents(tx: Prisma.TransactionClient, importId: string): Promise<void> {
    for (const { level, codeLength } of DISSOLVE_LEVELS) {
        await tx.$executeRaw`
            UPDATE "WilkerstatAreaStage" parent
            SET geom = child.geometry
            FROM (
                SELECT substring(code from 1 for ${codeLength}::int) AS parent_code,
                       ST_Multi(ST_Union(geom)) AS geometry
                FROM "WilkerstatAreaStage"
                WHERE "importId" = ${importId}
                  AND level = 'SUB_SLS'::"AreaLevel"
                  AND geom IS NOT NULL
                GROUP BY 1
            ) child
            WHERE parent."importId" = ${importId}
              AND parent.level = ${level}::"AreaLevel"
              AND parent.code = child.parent_code`;
    }
}

async function simplifyGeometries(tx: Prisma.TransactionClient, importId: string): Promise<void> {
    for (const [level, tolerance] of Object.entries(SIMPLIFY_TOLERANCE)) {
        await tx.$executeRaw`
            UPDATE "WilkerstatAreaStage"
            SET geom_simplified = ST_Multi(ST_SimplifyPreserveTopology(geom, ${tolerance}))
            WHERE "importId" = ${importId}
              AND level = ${level}::"AreaLevel"
              AND geom IS NOT NULL`;
    }
}

async function assertAllGeometriesValid(tx: Prisma.TransactionClient, importId: string): Promise<void> {
    const invalid = await tx.$queryRaw<Array<{ level: string; code: string }>>`
        SELECT level, code
        FROM "WilkerstatAreaStage"
        WHERE "importId" = ${importId}
          AND level <> 'PROVINSI'::"AreaLevel"
          AND (
            geom IS NULL OR ST_IsEmpty(geom) OR ST_SRID(geom) <> 4326
            OR GeometryType(geom) <> 'MULTIPOLYGON' OR NOT ST_IsValid(geom)
            OR geom_simplified IS NULL OR ST_IsEmpty(geom_simplified)
            OR ST_SRID(geom_simplified) <> 4326
            OR GeometryType(geom_simplified) <> 'MULTIPOLYGON'
            OR NOT ST_IsValid(geom_simplified)
          )
        ORDER BY level, code
        LIMIT 1`;
    if (invalid[0]) {
        throw new AppError("VALIDATION", `Geometri hasil proyeksi ${invalid[0].level} "${invalid[0].code}" tidak valid`);
    }
}

async function swapVersion(tx: Prisma.TransactionClient, importId: string, versionId: string): Promise<void> {
    await tx.area.deleteMany({ where: { versionId } });
    await tx.$executeRaw`
        INSERT INTO "Area" (id, "versionId", level, code, "parentCode", name, attrs, geom, geom_simplified)
        SELECT id, "versionId", level, code, "parentCode", name, attrs, geom, geom_simplified
        FROM "WilkerstatAreaStage"
        WHERE "importId" = ${importId}`;
}
