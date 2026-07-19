/**
 * Check import wilkerstat: fixture inline 2 SLS → assert jumlah Area per level
 * dan kebenaran dissolve parent (ST_Union).
 *
 * Prasyarat: DATABASE_URL hidup, schema terpasang, dan `bun run setup:postgis`
 * sudah dijalankan (kolom geom harus ada).
 *
 * Usage: bun run test:wilkerstat
 *
 * ponytail: langkah SQL import diduplikasi dari
 * services/gis/src/wilkerstat/wilkerstat.service.ts — check ini memverifikasi
 * logika SQL/dissolve, bukan wiring Nest; upgrade ke hit endpoint HTTP asli
 * saat service punya harness docker-compose test.
 */
import assert from "node:assert";
import { PrismaClient, Prisma } from "@prisma/client";

const prisma = new PrismaClient();
const VERSION_CODE = "9999.1"; // versi scratch, dibersihkan di akhir

// Dua SLS bertetangga (unit square 0.01°) dalam satu desa 6501010001:
// idsls 14 digit = kdprov(2) kdkab(2) kdkec(3) kddesa(3) kdsls(4)
const FIXTURE = {
    type: "FeatureCollection",
    features: [
        {
            type: "Feature",
            properties: {
                idsls: "65010100010001",
                nmsls: "SLS Uji 1",
                nmdesa: "Desa Uji",
                nmkec: "Kecamatan Uji",
                nmkab: "Kabupaten Uji",
                nmprov: "Kalimantan Utara",
                luas: 1,
                muatan: 10,
                kk: 5,
            },
            geometry: {
                type: "Polygon",
                coordinates: [
                    [
                        [117.0, 3.0],
                        [117.01, 3.0],
                        [117.01, 3.01],
                        [117.0, 3.01],
                        [117.0, 3.0],
                    ],
                ],
            },
        },
        {
            type: "Feature",
            properties: {
                idsls: "65010100010002",
                nmsls: "SLS Uji 2",
                nmdesa: "Desa Uji",
                nmkec: "Kecamatan Uji",
                nmkab: "Kabupaten Uji",
                nmprov: "Kalimantan Utara",
                luas: 1,
                muatan: 12,
                kk: 6,
            },
            geometry: {
                type: "Polygon",
                coordinates: [
                    [
                        [117.01, 3.0],
                        [117.02, 3.0],
                        [117.02, 3.01],
                        [117.01, 3.01],
                        [117.01, 3.0],
                    ],
                ],
            },
        },
    ],
};

const PARENT_LEVELS = [
    { level: "DESA", codeLen: 10, parentLen: 7, nameProp: "nmdesa" },
    { level: "KECAMATAN", codeLen: 7, parentLen: 4, nameProp: "nmkec" },
    { level: "KABUPATEN", codeLen: 4, parentLen: 2, nameProp: "nmkab" },
    { level: "PROVINSI", codeLen: 2, parentLen: null as number | null, nameProp: "nmprov" },
];

async function cleanup(versionId?: string) {
    const version =
        versionId != null
            ? { id: versionId }
            : await prisma.wilkerstatVersion.findUnique({ where: { code: VERSION_CODE } });
    if (!version) return;
    await prisma.area.deleteMany({ where: { versionId: version.id } });
    await prisma.wilkerstatVersion.delete({ where: { id: version.id } });
}

async function main() {
    await cleanup(); // sisa run sebelumnya

    const version = await prisma.wilkerstatVersion.create({
        data: { code: VERSION_CODE, year: 9999, semester: 1 },
    });
    const versionId = version.id;

    try {
        // 1. Insert SLS
        await prisma.area.createMany({
            data: FIXTURE.features.map((f) => ({
                versionId,
                level: "SLS" as const,
                code: f.properties.idsls,
                parentCode: f.properties.idsls.slice(0, 10),
                name: f.properties.nmsls,
                attrs: { luas: f.properties.luas, muatan: f.properties.muatan, kk: f.properties.kk },
            })),
        });

        // 2. Geom SLS
        const values = Prisma.join(
            FIXTURE.features.map(
                (f) => Prisma.sql`(${f.properties.idsls}::text, ${JSON.stringify(f.geometry)}::text)`
            )
        );
        await prisma.$executeRaw`
            UPDATE "Area" a
            SET geom = ST_Multi(ST_GeomFromGeoJSON(v.gj))
            FROM (VALUES ${values}) AS v(code, gj)
            WHERE a."versionId" = ${versionId} AND a.code = v.code`;

        // 3. Parent + dissolve dari SLS
        for (const { level, codeLen, parentLen, nameProp } of PARENT_LEVELS) {
            const parents = new Map<string, string>();
            for (const f of FIXTURE.features) {
                const pcode = f.properties.idsls.slice(0, codeLen);
                if (!parents.has(pcode)) {
                    parents.set(pcode, String((f.properties as Record<string, unknown>)[nameProp]));
                }
            }
            await prisma.area.createMany({
                data: [...parents.entries()].map(([pcode, name]) => ({
                    versionId,
                    level: level as "DESA" | "KECAMATAN" | "KABUPATEN" | "PROVINSI",
                    code: pcode,
                    parentCode: parentLen ? pcode.slice(0, parentLen) : null,
                    name,
                })),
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
        }

        // === Asserts ===
        const counts = await prisma.area.groupBy({
            by: ["level"],
            where: { versionId },
            _count: true,
        });
        const byLevel = Object.fromEntries(counts.map((c) => [c.level, c._count]));
        assert.strictEqual(byLevel.SLS, 2, "SLS harus 2");
        assert.strictEqual(byLevel.DESA, 1, "DESA harus 1");
        assert.strictEqual(byLevel.KECAMATAN, 1, "KECAMATAN harus 1");
        assert.strictEqual(byLevel.KABUPATEN, 1, "KABUPATEN harus 1");
        assert.strictEqual(byLevel.PROVINSI, 1, "PROVINSI harus 1");

        // parentCode = substring code
        const areas = await prisma.area.findMany({ where: { versionId } });
        for (const a of areas) {
            if (a.level === "PROVINSI") {
                assert.strictEqual(a.parentCode, null, "PROVINSI tanpa parent");
            } else {
                assert.ok(
                    a.parentCode && a.code.startsWith(a.parentCode),
                    `parentCode ${a.parentCode} harus prefix dari ${a.code}`
                );
            }
        }

        // Dissolve benar: luas DESA ≈ jumlah luas 2 SLS (union square bertetangga)
        const [row] = await prisma.$queryRaw<{ desa: number; sls_sum: number }[]>`
            SELECT
                (SELECT ST_Area(geom) FROM "Area"
                 WHERE "versionId" = ${versionId} AND level = 'DESA'::"AreaLevel") AS desa,
                (SELECT SUM(ST_Area(geom)) FROM "Area"
                 WHERE "versionId" = ${versionId} AND level = 'SLS'::"AreaLevel") AS sls_sum`;
        assert.ok(
            Math.abs(row.desa - row.sls_sum) < 1e-9,
            `Luas desa hasil dissolve (${row.desa}) harus ≈ jumlah luas SLS (${row.sls_sum})`
        );

        console.log("✅ test-wilkerstat-import: semua assert lolos");
        console.log("   Area per level:", byLevel);
    } finally {
        await cleanup(versionId);
    }
}

main()
    .catch((e) => {
        console.error("❌ test-wilkerstat-import gagal:", e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
