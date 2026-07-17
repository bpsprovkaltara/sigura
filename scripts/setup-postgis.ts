/**
 * Setup PostGIS untuk tabel Area (SIGURA V2 Wilkerstat).
 *
 * Idempotent — aman dijalankan berulang. Jalankan SETELAH `prisma db push`
 * sudah membuat tabel "Area" (kolom geometry tidak dimodelkan di Prisma
 * karena proyek pakai db push, bukan migrations).
 *
 * Usage: bun run scripts/setup-postgis.ts
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const STATEMENTS = [
    `CREATE EXTENSION IF NOT EXISTS postgis;`,
    `ALTER TABLE "Area" ADD COLUMN IF NOT EXISTS geom geometry(MultiPolygon,4326);`,
    `ALTER TABLE "Area" ADD COLUMN IF NOT EXISTS geom_simplified geometry(MultiPolygon,4326);`,
    `CREATE INDEX IF NOT EXISTS area_geom_gist_idx ON "Area" USING GIST (geom);`,
    `CREATE INDEX IF NOT EXISTS area_geom_simplified_gist_idx ON "Area" USING GIST (geom_simplified);`,
    // SIGURA V2 — Core Platform: Submission & Attachment geometri (raw SQL,
    // sama alasan seperti Area — proyek pakai `prisma db push`, kolom
    // geometry tidak dimodelkan di Prisma).
    `ALTER TABLE "Submission" ADD COLUMN IF NOT EXISTS geom geometry(Point,4326);`,
    `CREATE INDEX IF NOT EXISTS submission_geom_gist_idx ON "Submission" USING GIST (geom);`,
    `CREATE INDEX IF NOT EXISTS submission_data_gin_idx ON "Submission" USING GIN (data);`,
    `ALTER TABLE "Attachment" ADD COLUMN IF NOT EXISTS geom geometry(Point,4326);`,
    `CREATE INDEX IF NOT EXISTS attachment_geom_gist_idx ON "Attachment" USING GIST (geom);`,
];

async function main() {
    for (const sql of STATEMENTS) {
        console.log(`→ ${sql}`);
        await prisma.$executeRawUnsafe(sql);
    }
    console.log("✅ PostGIS setup selesai.");
}

main()
    .catch((e) => {
        console.error("❌ PostGIS setup gagal:", e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
