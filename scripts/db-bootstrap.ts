/**
 * Cek apakah database masih kosong (belum punya baseline V2).
 *
 * Exit code: 0 = sudah ada baseline (tidak perlu bootstrap),
 *            10 = kosong, entrypoint harus menerapkan prisma/bootstrap/baseline.sql,
 *            lainnya = error (DB belum siap, dll.).
 *
 * Sengaja hanya MEMBACA. Penerapan baseline dilakukan entrypoint lewat
 * `prisma db execute`, supaya tidak ada schema sync destruktif.
 */
import { PrismaClient } from "@prisma/client";

const EMPTY_DB_EXIT_CODE = 10;
const prisma = new PrismaClient();

async function main() {
    const rows = await prisma.$queryRaw<{ present: boolean }[]>`
        SELECT to_regclass('"Submission"') IS NOT NULL AS present
    `;
    if (rows[0]?.present) {
        console.log("✓ Baseline sudah ada, bootstrap dilewati.");
        return 0;
    }
    console.log("ℹ️  Database kosong, baseline perlu diterapkan.");
    return EMPTY_DB_EXIT_CODE;
}

main()
    .then((code) => {
        process.exitCode = code;
    })
    .catch((e) => {
        console.error("❌ Cek bootstrap gagal:", e instanceof Error ? e.message : e);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
