/**
 * Final retirement gate for the SIGURA V1 database objects.
 *
 * The default mode is a read-only audit:
 *   bun scripts/retire-v1.ts
 *
 * Destructive mode is intentionally cumbersome and must only be used during an
 * approved maintenance window, after a restorable backup has been produced:
 *   bun scripts/retire-v1.ts --apply \
 *     --confirm=RETIRE_SIGURA_V1 \
 *     --backup-verified=RESTORE_TESTED \
 *     --backup-file=/absolute/path/to/verified-backup.sql
 *
 * This script uses raw SQL so it remains runnable after the V1 Prisma models
 * have been removed. Re-running it after a successful cutover is a safe no-op.
 */
import { open, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const VERSION_CODE = "2024.1";
const CONFIRMATION = "RETIRE_SIGURA_V1";
const BACKUP_CONFIRMATION = "RESTORE_TESTED";

type Check = {
    name: string;
    failures: number;
    detail?: string;
};

function argument(name: string): string | undefined {
    const prefix = `--${name}=`;
    return process.argv.find((value) => value.startsWith(prefix))?.slice(prefix.length);
}

async function relationExists(name: string): Promise<boolean> {
    const rows = await prisma.$queryRawUnsafe<{ exists: boolean }[]>(
        `SELECT to_regclass($1) IS NOT NULL AS exists`,
        `public.${name}`
    );
    return rows[0]?.exists ?? false;
}

async function scalar(sql: string, ...values: unknown[]): Promise<number> {
    const rows = await prisma.$queryRawUnsafe<{ count: bigint | number }[]>(sql, ...values);
    return Number(rows[0]?.count ?? 0);
}

async function auditBusiness(): Promise<Check[]> {
    if (!(await relationExists("Business"))) return [];
    if (!(await relationExists("Submission"))) {
        return [{ name: "Business has a Submission destination", failures: 1, detail: "Submission table is absent" }];
    }

    const checks: Check[] = [];
    checks.push({
        name: "one migrated Submission per Business",
        failures: await scalar(`
            SELECT count(*)::bigint AS count
            FROM "Business" b
            LEFT JOIN LATERAL (
                SELECT count(*)::int AS matches
                FROM "Submission" s
                WHERE s.data->>'_migratedFromBusinessId' = b.id
            ) m ON true
            WHERE m.matches <> 1`),
    });

    checks.push({
        name: "Business fields, coordinates, owner, timestamps, area, and status match",
        failures: await scalar(`
            SELECT count(*)::bigint AS count
            FROM "Business" b
            JOIN "Submission" s ON s.data->>'_migratedFromBusinessId' = b.id
            WHERE s.data->>'name' IS DISTINCT FROM b.name
               OR s.data->>'commercialName' IS DISTINCT FROM b."commercialName"
               OR s.data->>'ownerName' IS DISTINCT FROM b."ownerName"
               OR s.data->>'address' IS DISTINCT FROM b.address
               OR s.data->>'phone' IS DISTINCT FROM b.phone
               OR s.data->>'whatsapp' IS DISTINCT FROM b.whatsapp
               OR s.data->>'email' IS DISTINCT FROM b.email
               OR s.data->>'website' IS DISTINCT FROM b.website
               OR s.data->>'category' IS DISTINCT FROM b.category::text
               OR s.data->>'kbli' IS DISTINCT FROM b.kbli
               OR s.data->>'businessActivity' IS DISTINCT FROM b."businessActivity"
               OR (s.data->>'yearEstablished')::int IS DISTINCT FROM b."yearEstablished"
               OR s.data->>'products' IS DISTINCT FROM b.products
               OR s.data->>'nib' IS DISTINCT FROM b.nib
               OR s.data->>'status' IS DISTINCT FROM b.status::text
               OR s.latitude IS DISTINCT FROM b.latitude
               OR s.longitude IS DISTINCT FROM b.longitude
               OR s.accuracy IS DISTINCT FROM b.accuracy
               OR s."areaCode" IS DISTINCT FROM b."slsCode"
               OR s."submittedById" IS DISTINCT FROM b."userId"
               OR s."createdAt" IS DISTINCT FROM b."createdAt"
               OR s.status::text <> 'APPROVED'
               OR s.mode::text <> 'ENUMERATOR'`),
    });

    checks.push({
        name: "Submission point geometry matches Business coordinates",
        failures: await scalar(`
            SELECT count(*)::bigint AS count
            FROM "Business" b
            JOIN "Submission" s ON s.data->>'_migratedFromBusinessId' = b.id
            WHERE s.geom IS NULL
               OR NOT ST_Equals(s.geom, ST_SetSRID(ST_MakePoint(b.longitude, b.latitude), 4326))`),
    });

    checks.push({
        name: "each V1 photo has a migrated Attachment",
        failures: await scalar(`
            SELECT count(*)::bigint AS count
            FROM "Business" b
            JOIN "Submission" s ON s.data->>'_migratedFromBusinessId' = b.id
            WHERE (b."photoUrl" IS NOT NULL OR b."photoBlob" IS NOT NULL)
              AND NOT EXISTS (
                  SELECT 1 FROM "Attachment" a
                  WHERE a."submissionId" = s.id
                    AND (
                        (b."photoUrl" IS NOT NULL AND a.url = b."photoUrl")
                        OR (b."photoBlob" IS NOT NULL AND (a.url = b."photoBlob" OR a.url LIKE 'data:%'))
                    )
              )`),
        detail: "photoBlob must be materialized as an Attachment before retirement",
    });

    checks.push({
        name: "each migrated Submission has an APPROVED migration StatusLog",
        failures: await scalar(`
            SELECT count(*)::bigint AS count
            FROM "Business" b
            JOIN "Submission" s ON s.data->>'_migratedFromBusinessId' = b.id
            WHERE NOT EXISTS (
                SELECT 1 FROM "StatusLog" l
                WHERE l."submissionId" = s.id AND l."toStatus"::text = 'APPROVED'
            )`),
    });

    return checks;
}

async function auditAreas(): Promise<Check[]> {
    if (!(await relationExists("SLSBoundary"))) return [];
    if (!(await relationExists("Area")) || !(await relationExists("WilkerstatVersion"))) {
        return [{ name: "SLSBoundary has an Area destination", failures: 1, detail: "Area master is absent" }];
    }

    const versionCount = await scalar(
        `SELECT count(*)::bigint AS count FROM "WilkerstatVersion" WHERE code = $1`,
        VERSION_CODE
    );
    if (versionCount !== 1) {
        return [{
            name: `WilkerstatVersion ${VERSION_CODE} exists exactly once`,
            failures: 1,
            detail: `found ${versionCount}`,
        }];
    }

    return [
        {
            name: "every SLSBoundary has exactly one matching Area SLS",
            failures: await scalar(`
                SELECT count(*)::bigint AS count
                FROM "SLSBoundary" s
                LEFT JOIN LATERAL (
                    SELECT count(*)::int AS matches
                    FROM "Area" a
                    JOIN "WilkerstatVersion" v ON v.id = a."versionId"
                    WHERE v.code = $1 AND a.level::text = 'SLS' AND a.code = s."slsCode"
                ) m ON true
                WHERE m.matches <> 1`, VERSION_CODE),
        },
        {
            name: "Area contains no extra SLS codes for the migration version",
            failures: await scalar(`
                SELECT count(*)::bigint AS count
                FROM "Area" a
                JOIN "WilkerstatVersion" v ON v.id = a."versionId"
                LEFT JOIN "SLSBoundary" s ON s."slsCode" = a.code
                WHERE v.code = $1 AND a.level::text = 'SLS' AND s.id IS NULL`, VERSION_CODE),
        },
        {
            name: "SLS names, parent codes, and full geometry match",
            failures: await scalar(`
                SELECT count(*)::bigint AS count
                FROM "SLSBoundary" s
                JOIN "WilkerstatVersion" v ON v.code = $1
                JOIN "Area" a ON a."versionId" = v.id AND a.level::text = 'SLS' AND a.code = s."slsCode"
                WHERE a.name IS DISTINCT FROM s."slsName"
                   OR a."parentCode" IS DISTINCT FROM left(s."slsCode", 10)
                   OR a.geom IS NULL
                   OR NOT ST_Equals(a.geom, ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(s.geojson::text), 4326)))`, VERSION_CODE),
        },
        {
            name: "all hierarchy levels and simplified geometries are available",
            failures: await scalar(`
                WITH expected(level, code, parent_code) AS (
                    SELECT 'SLS', "slsCode", left("slsCode", 10) FROM "SLSBoundary"
                    UNION SELECT 'DESA', left("slsCode", 10), left("slsCode", 7) FROM "SLSBoundary"
                    UNION SELECT 'KECAMATAN', left("slsCode", 7), left("slsCode", 4) FROM "SLSBoundary"
                    UNION SELECT 'KABUPATEN', left("slsCode", 4), left("slsCode", 2) FROM "SLSBoundary"
                    UNION SELECT 'PROVINSI', left("slsCode", 2), NULL::text FROM "SLSBoundary"
                )
                SELECT count(*)::bigint AS count
                FROM expected e
                JOIN "WilkerstatVersion" v ON v.code = $1
                LEFT JOIN "Area" a
                  ON a."versionId" = v.id AND a.level::text = e.level AND a.code = e.code
                WHERE a.id IS NULL OR a."parentCode" IS DISTINCT FROM e.parent_code
                   OR a.geom IS NULL OR a.geom_simplified IS NULL`, VERSION_CODE),
        },
    ];
}

async function validateBackup(path: string | undefined): Promise<string> {
    if (!path) throw new Error("--backup-file=/absolute/path/to/verified-backup.sql is required with --apply");
    const absolute = resolve(path);
    const info = await stat(absolute);
    if (!info.isFile() || info.size === 0) throw new Error(`backup is missing or empty: ${absolute}`);
    const handle = await open(absolute, "r");
    try {
        const header = Buffer.alloc(Math.min(info.size, 128));
        await handle.read(header, 0, header.length, 0);
        const text = header.toString("utf8");
        const looksLikePgDump = text.startsWith("PGDMP") || text.includes("PostgreSQL database dump");
        if (!looksLikePgDump) throw new Error(`backup is not recognizable as a pg_dump file: ${absolute}`);
    } finally {
        await handle.close();
    }
    return absolute;
}

async function main() {
    const apply = process.argv.includes("--apply");
    const businessExists = await relationExists("Business");
    const boundaryExists = await relationExists("SLSBoundary");

    if (!businessExists && !boundaryExists) {
        console.log("V1 database objects are already absent; nothing to retire (idempotent no-op).");
        return;
    }

    console.log(`SIGURA V1 retirement ${apply ? "APPLY GATE" : "READ-ONLY AUDIT"}`);
    const checks = [...(await auditBusiness()), ...(await auditAreas())];
    for (const check of checks) {
        const suffix = check.detail ? ` — ${check.detail}` : "";
        console.log(`${check.failures === 0 ? "PASS" : "FAIL"} ${check.name}: ${check.failures}${suffix}`);
    }

    const failures = checks.reduce((total, check) => total + check.failures, 0);
    if (failures > 0) throw new Error(`retirement blocked by ${failures} failed row check(s)`);
    if (!apply) {
        console.log("Audit passed. No database objects were changed. Use the documented approved cutover procedure for --apply.");
        return;
    }

    if (argument("confirm") !== CONFIRMATION) {
        throw new Error(`--confirm=${CONFIRMATION} is required with --apply`);
    }
    if (argument("backup-verified") !== BACKUP_CONFIRMATION) {
        throw new Error(`--backup-verified=${BACKUP_CONFIRMATION} is required after a successful restore test`);
    }
    const backup = await validateBackup(argument("backup-file"));
    console.log(`Verified non-empty backup file: ${backup}`);

    await prisma.$transaction(async (tx) => {
        // Fixed identifiers only: never interpolate user input into destructive SQL.
        await tx.$executeRawUnsafe(`DROP TABLE IF EXISTS "Business"`);
        await tx.$executeRawUnsafe(`DROP TABLE IF EXISTS "SLSBoundary"`);
        await tx.$executeRawUnsafe(`DROP TYPE IF EXISTS "BusinessStatus"`);
        await tx.$executeRawUnsafe(`DROP TYPE IF EXISTS "KBLICategory"`);
    });
    console.log("SIGURA V1 tables and enum types retired in one transaction.");
}

main()
    .catch((error) => {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
