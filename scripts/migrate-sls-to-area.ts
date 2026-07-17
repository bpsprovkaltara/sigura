/**
 * Migrasi SLSBoundary (skema lama) → Area level SLS di bawah WilkerstatVersion
 * "2024.1" (dibuat ACTIVE bila belum ada).
 *
 * Idempotent: skip kode SLS yang sudah ada di versi tsb (mis. sudah
 * dipopulasi via import GIS service). Bila ada baris SLS baru yang
 * dimasukkan, seluruh dissolve parent (DESA/KECAMATAN/KABUPATEN/PROVINSI)
 * + simplify untuk versi itu dijalankan ulang penuh — SQL sama persis
 * dengan scripts/test-wilkerstat-import.ts (termasuk cast `::int` pada
 * substring, itu penting untuk Postgres memilih overload substring yang
 * benar).
 *
 * Prasyarat: `prisma db push` + `bun run setup:postgis` sudah dijalankan.
 *
 * Usage: bun run migrate:area
 */
import { PrismaClient, Prisma } from "@prisma/client";

const prisma = new PrismaClient();
const VERSION_CODE = "2024.1";

const PARENT_LEVELS = [
    { level: "DESA" as const, codeLen: 10, parentLen: 7 as number | null, nameField: "desa" as const },
    { level: "KECAMATAN" as const, codeLen: 7, parentLen: 4, nameField: "kecamatan" as const },
    { level: "KABUPATEN" as const, codeLen: 4, parentLen: 2, nameField: "kabupaten" as const },
    { level: "PROVINSI" as const, codeLen: 2, parentLen: null, nameField: "provinsi" as const },
];

// Sama seperti services/gis/src/wilkerstat/levels.ts — dipertahankan konsisten
// supaya Area hasil migrasi ini bisa di-bbox-query sama seperti hasil import GIS.
const SIMPLIFY_TOLERANCE: Record<string, number> = {
    SLS: 0.0001,
    DESA: 0.0003,
    KECAMATAN: 0.001,
    KABUPATEN: 0.002,
    PROVINSI: 0.005,
};

async function main() {
    let version = await prisma.wilkerstatVersion.findUnique({ where: { code: VERSION_CODE } });
    if (!version) {
        version = await prisma.wilkerstatVersion.create({
            data: { code: VERSION_CODE, year: 2024, semester: 1, status: "ACTIVE", importedAt: new Date() },
        });
        console.log(`→ WilkerstatVersion ${VERSION_CODE} dibuat (ACTIVE)`);
    } else {
        console.log(`→ WilkerstatVersion ${VERSION_CODE} sudah ada (status ${version.status})`);
    }
    const versionId = version.id;

    const boundaries = await prisma.sLSBoundary.findMany();
    console.log(`→ SLSBoundary: ${boundaries.length} baris`);

    if (boundaries.length === 0) {
        console.log("✅ Tidak ada SLSBoundary untuk dimigrasi — no-op.");
        return;
    }

    const existing = await prisma.area.findMany({
        where: { versionId, level: "SLS", code: { in: boundaries.map((b) => b.slsCode) } },
        select: { code: true },
    });
    const existingCodes = new Set(existing.map((a) => a.code));
    const newBoundaries = boundaries.filter((b) => !existingCodes.has(b.slsCode));

    console.log(`→ Sudah ada di versi ${VERSION_CODE}: ${existingCodes.size}, baru: ${newBoundaries.length}`);

    if (newBoundaries.length === 0) {
        console.log("✅ Tidak ada SLS baru — no-op.");
        return;
    }

    // 1. Insert Area level SLS
    await prisma.area.createMany({
        data: newBoundaries.map((b) => ({
            versionId,
            level: "SLS" as const,
            code: b.slsCode,
            parentCode: b.slsCode.slice(0, 10),
            name: b.slsName,
        })),
        skipDuplicates: true,
    });

    // 2. Geom SLS dari kolom geojson (geometry, bukan Feature)
    const GEOM_BATCH_SIZE = 200;
    for (let i = 0; i < newBoundaries.length; i += GEOM_BATCH_SIZE) {
        const chunk = newBoundaries.slice(i, i + GEOM_BATCH_SIZE);
        const values = Prisma.join(
            chunk.map((b) => Prisma.sql`(${b.slsCode}::text, ${JSON.stringify(b.geojson)}::text)`)
        );
        await prisma.$executeRaw`
            UPDATE "Area" a
            SET geom = ST_Multi(ST_GeomFromGeoJSON(v.gj))
            FROM (VALUES ${values}) AS v(code, gj)
            WHERE a."versionId" = ${versionId} AND a.code = v.code`;
    }
    console.log(`→ Geom ditulis untuk ${newBoundaries.length} SLS baru`);

    // 3. Parent rows (nama dari SLSBoundary) + dissolve PENUH untuk versi ini
    //    (bukan cuma dari baris baru — supaya parent tetap konsisten dengan
    //    seluruh SLS yang sudah ada di versi).
    for (const { level, codeLen, parentLen, nameField } of PARENT_LEVELS) {
        const parents = new Map<string, string>();
        for (const b of newBoundaries) {
            const pcode = b.slsCode.slice(0, codeLen);
            if (!parents.has(pcode)) parents.set(pcode, b[nameField]);
        }
        await prisma.area.createMany({
            data: [...parents.entries()].map(([pcode, name]) => ({
                versionId,
                level: level as "DESA" | "KECAMATAN" | "KABUPATEN" | "PROVINSI",
                code: pcode,
                parentCode: parentLen ? pcode.slice(0, parentLen) : null,
                name,
            })),
            skipDuplicates: true,
        });

        await prisma.$executeRaw`
            UPDATE "Area" p
            SET geom = c.g
            FROM (
                SELECT substring(code from 1 for ${codeLen}::int) AS pcode,
                       ST_Multi(ST_Union(geom)) AS g
                FROM "Area"
                WHERE "versionId" = ${versionId} AND level = 'SLS'::"AreaLevel" AND geom IS NOT NULL
                GROUP BY 1
            ) c
            WHERE p."versionId" = ${versionId}
              AND p.level = ${level}::"AreaLevel"
              AND p.code = c.pcode`;
        console.log(`→ Dissolve ${level} selesai`);
    }

    // 4. geom_simplified — dibutuhkan bboxAreas() (src/modules/spatial) untuk serving peta
    for (const [level, tolerance] of Object.entries(SIMPLIFY_TOLERANCE)) {
        await prisma.$executeRaw`
            UPDATE "Area"
            SET geom_simplified = ST_Multi(ST_SimplifyPreserveTopology(geom, ${tolerance}))
            WHERE "versionId" = ${versionId}
              AND level = ${level}::"AreaLevel"
              AND geom IS NOT NULL`;
    }
    console.log("→ geom_simplified selesai");

    const counts = await prisma.area.groupBy({ by: ["level"], where: { versionId }, _count: true });
    console.log("✅ Migrasi SLS → Area selesai. Area per level:", Object.fromEntries(counts.map((c) => [c.level, c._count])));
}

main()
    .catch((e) => {
        console.error("❌ migrate-sls-to-area gagal:", e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
