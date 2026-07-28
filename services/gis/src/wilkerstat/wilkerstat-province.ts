import { ConflictException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { SIMPLIFY_TOLERANCE } from "./levels";

/**
 * Staging repository men-dissolve sampai KABUPATEN saja. PROVINSI baru bisa
 * dibentuk setelah kelima kabupaten berada di tabel Area, jadi finalisasinya
 * dijalankan sebagai langkah terakhir rilis.
 */
export async function finalizeProvince(
    tx: Prisma.TransactionClient,
    versionId: string
): Promise<void> {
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
    if (updated !== 1) {
        throw new ConflictException("Area provinsi untuk versi ini belum tersedia");
    }

    await tx.$executeRaw`
        UPDATE "Area"
        SET geom_simplified = ST_Multi(
            ST_SimplifyPreserveTopology(geom, ${SIMPLIFY_TOLERANCE.PROVINSI})
        )
        WHERE "versionId" = ${versionId}
          AND level = 'PROVINSI'::"AreaLevel"
          AND geom IS NOT NULL`;
}

export async function assertProvinceGeometry(
    tx: Prisma.TransactionClient,
    versionId: string
): Promise<void> {
    const rows = await tx.$queryRaw<Array<{ valid: boolean }>>`
        SELECT (
            geom IS NOT NULL
            AND NOT ST_IsEmpty(geom)
            AND ST_IsValid(geom)
            AND geom_simplified IS NOT NULL
            AND NOT ST_IsEmpty(geom_simplified)
            AND ST_IsValid(geom_simplified)
        ) AS valid
        FROM "Area"
        WHERE "versionId" = ${versionId}
          AND level = 'PROVINSI'::"AreaLevel"`;
    if (rows[0]?.valid !== true) {
        throw new ConflictException("Geometri provinsi hasil finalisasi tidak valid");
    }
}
