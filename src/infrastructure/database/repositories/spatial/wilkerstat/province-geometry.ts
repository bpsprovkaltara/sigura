import { Prisma } from "@prisma/client";
import { AppError } from "@/core/errors/app-error";
import { SIMPLIFY_TOLERANCE } from "@/core/entities/wilkerstat/levels";

export async function finalizeProvince(tx: Prisma.TransactionClient, versionId: string): Promise<void> {
    const updated = await tx.$executeRaw`
        UPDATE "Area" province
        SET geom = kabupaten.geometry
        FROM (
            SELECT ST_Multi(ST_Union(geom)) AS geometry
            FROM "Area"
            WHERE "versionId" = ${versionId}
              AND level = 'KABUPATEN'::"AreaLevel"
              AND geom IS NOT NULL
        ) kabupaten
        WHERE province."versionId" = ${versionId}
          AND province.level = 'PROVINSI'::"AreaLevel"`;
    if (updated !== 1) throw new AppError("CONFLICT", "Area provinsi untuk versi ini belum tersedia");

    await tx.$executeRaw`
        UPDATE "Area"
        SET geom_simplified = ST_Multi(ST_SimplifyPreserveTopology(geom, ${SIMPLIFY_TOLERANCE.PROVINSI}))
        WHERE "versionId" = ${versionId}
          AND level = 'PROVINSI'::"AreaLevel"
          AND geom IS NOT NULL`;

    const rows = await tx.$queryRaw<Array<{ valid: boolean }>>`
        SELECT (
            geom IS NOT NULL AND NOT ST_IsEmpty(geom) AND ST_IsValid(geom)
            AND geom_simplified IS NOT NULL AND NOT ST_IsEmpty(geom_simplified) AND ST_IsValid(geom_simplified)
        ) AS valid
        FROM "Area"
        WHERE "versionId" = ${versionId}
          AND level = 'PROVINSI'::"AreaLevel"`;
    if (rows[0]?.valid !== true) throw new AppError("CONFLICT", "Geometri provinsi hasil finalisasi tidak valid");
}

export async function assertSnapshotUsable(
    tx: Prisma.TransactionClient,
    versionId: string,
    code: string,
    legacy: boolean
): Promise<void> {
    const [row] = await tx.$queryRaw<Array<{ subsls: bigint; provinsi: bigint; broken: bigint }>>`
        SELECT
          count(*) FILTER (WHERE level = 'SUB_SLS'::"AreaLevel") AS subsls,
          count(*) FILTER (WHERE level = 'PROVINSI'::"AreaLevel") AS provinsi,
          count(*) FILTER (WHERE geom IS NULL OR ST_IsEmpty(geom) OR NOT ST_IsValid(geom)) AS broken
        FROM "Area"
        WHERE "versionId" = ${versionId}`;

    if (Number(row?.provinsi ?? 0) !== 1) throw new AppError("CONFLICT", `Snapshot versi ${code} tidak punya area provinsi`);
    if (Number(row?.broken ?? 0) > 0) throw new AppError("CONFLICT", `Snapshot versi ${code} memuat geometri rusak`);
    if (!legacy && Number(row?.subsls ?? 0) === 0) {
        throw new AppError("CONFLICT", `Snapshot versi ${code} tidak memuat SUB_SLS`);
    }
}
