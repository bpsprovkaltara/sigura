/**
 * Check src/modules/spatial detectArea: pilih satu SLS nyata dari Area versi
 * ACTIVE, ambil titik di dalamnya (ST_PointOnSurface), assert detectArea
 * menemukan kode yang sama. Assert juga titik di tengah laut (0,0) → null.
 *
 * Prasyarat: DATABASE_URL hidup, `prisma db push` + `bun run setup:postgis`
 * sudah dijalankan, dan ada WilkerstatVersion berstatus ACTIVE dengan Area
 * level SLS ber-geom (mis. hasil `bun run migrate:area` / import GIS service).
 *
 * Usage: bun run test:detect
 */
import assert from "node:assert";
import { PrismaClient } from "@prisma/client";
import { detectArea } from "../src/modules/spatial";

const prisma = new PrismaClient();

async function main() {
    const activeVersion = await prisma.wilkerstatVersion.findFirst({ where: { status: "ACTIVE" } });
    assert.ok(activeVersion, "Butuh WilkerstatVersion ACTIVE untuk test ini");

    const [sample] = await prisma.$queryRaw<{ code: string; name: string; lat: number; lng: number }[]>`
        SELECT code, name,
               ST_Y(ST_PointOnSurface(geom)) AS lat,
               ST_X(ST_PointOnSurface(geom)) AS lng
        FROM "Area"
        WHERE "versionId" = ${activeVersion!.id}
          AND level = 'SLS'::"AreaLevel"
          AND geom IS NOT NULL
        LIMIT 1`;
    assert.ok(sample, "Butuh minimal 1 Area level SLS ber-geom di versi ACTIVE untuk test ini");

    const hit = await detectArea(sample.lat, sample.lng);
    assert.ok(hit, `detectArea(${sample.lat}, ${sample.lng}) harus menemukan SLS ${sample.code}`);
    assert.strictEqual(hit!.areaCode, sample.code, "areaCode harus cocok dengan SLS sumber");
    assert.strictEqual(hit!.versionCode, activeVersion!.code, "versionCode harus versi ACTIVE");
    console.log(`✅ Titik dalam SLS ${sample.code} (${sample.name}) terdeteksi benar`);

    // Titik di tengah laut (0,0) — jauh dari wilayah Kalimantan Utara manapun
    const oceanHit = await detectArea(0, 0);
    assert.strictEqual(oceanHit, null, "Titik (0,0) di tengah laut harus null");
    console.log("✅ Titik (0,0) di luar semua Area → null");

    console.log("✅ test-detect-area: semua assert lolos");
}

main()
    .catch((e) => {
        console.error("❌ test-detect-area gagal:", e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
