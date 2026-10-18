import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import {
    ensureIntegrationDatabase,
    ensureMigrationContractDatabase,
} from "./integration-database";

async function main(): Promise<void> {
    const databaseUrl = await ensureIntegrationDatabase();
    const migrationDatabaseUrl = await ensureMigrationContractDatabase();
    const repositoryRoot = fileURLToPath(new URL("../../..", import.meta.url));
    const commands: Array<{ args: string[]; databaseUrl: string }> = [
    {
        args: [
        "pnpm",
        "exec",
        "prisma",
        "db",
        "push",
        "--schema=prisma/schema.prisma",
        "--skip-generate",
        "--accept-data-loss",
        ],
        databaseUrl,
    },
    {
        args: [
        "pnpm",
        "exec",
        "prisma",
        "db",
        "execute",
        "--schema=prisma/schema.prisma",
        "--file=prisma/migrations/20260725000000_wilkerstat_master_registry/migration.sql",
        ],
        databaseUrl,
    },
    {
        args: [
            "pnpm",
            "exec",
            "prisma",
            "db",
            "execute",
            "--schema=prisma/schema.prisma",
            "--file=services/gis/test/fixtures/pre-atomic-wilkerstat.sql",
        ],
        databaseUrl: migrationDatabaseUrl,
    },
    ...Array.from({ length: 2 }, () => ({
        args: [
            "pnpm",
            "exec",
            "prisma",
            "db",
            "execute",
            "--schema=prisma/schema.prisma",
            "--file=prisma/migrations/20260725000000_wilkerstat_master_registry/migration.sql",
        ],
        databaseUrl: migrationDatabaseUrl,
    })),
    ];

    for (const command of commands) {
        const result = spawnSync(command.args[0], command.args.slice(1), {
            cwd: repositoryRoot,
            env: { ...process.env, DATABASE_URL: command.databaseUrl },
            stdio: "inherit",
        });
        if (result.status !== 0) {
            throw new Error(`Gagal menyiapkan database integration test (exit ${result.status})`);
        }
    }

    const migrationDatabase = new PrismaClient({
        datasources: { db: { url: migrationDatabaseUrl } },
    });
    try {
        const [contract] = await migrationDatabase.$queryRaw<
        Array<{
            has_blok_sensus: boolean;
            has_stage: boolean;
            has_old_unique: boolean;
            has_new_unique: boolean;
            has_stage_fk: boolean;
            has_batch: boolean;
            has_current_slot_index: boolean;
            has_cancelled: boolean;
            has_legacy: boolean;
        }>
    >`
        SELECT
          EXISTS (
            SELECT 1
            FROM pg_enum value
            JOIN pg_type type ON type.oid = value.enumtypid
            WHERE type.typname = 'AreaLevel' AND value.enumlabel = 'BLOK_SENSUS'
          ) AS has_blok_sensus,
          to_regclass('"WilkerstatAreaStage"') IS NOT NULL AS has_stage,
          to_regclass('"Area_versionId_code_key"') IS NOT NULL AS has_old_unique,
          to_regclass('"Area_versionId_level_code_key"') IS NOT NULL AS has_new_unique,
          EXISTS (
            SELECT 1
            FROM information_schema.table_constraints
            WHERE table_name = 'WilkerstatAreaStage'
              AND constraint_name = 'WilkerstatAreaStage_versionId_fkey'
              AND constraint_type = 'FOREIGN KEY'
          ) AS has_stage_fk,
          to_regclass('"WilkerstatImportBatch"') IS NOT NULL AS has_batch,
          to_regclass('"wilkerstat_batch_current_slot"') IS NOT NULL AS has_current_slot_index,
          EXISTS (
            SELECT 1
            FROM pg_enum value
            JOIN pg_type type ON type.oid = value.enumtypid
            WHERE type.typname = 'VersionStatus' AND value.enumlabel = 'CANCELLED'
          ) AS has_cancelled,
          EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'WilkerstatVersion' AND column_name = 'legacy'
          ) AS has_legacy`;
        if (
            contract?.has_blok_sensus !== false ||
            !contract.has_stage ||
            contract.has_old_unique ||
            !contract.has_new_unique ||
            !contract.has_stage_fk ||
            !contract.has_batch ||
            !contract.has_current_slot_index ||
            !contract.has_cancelled ||
            !contract.has_legacy
        ) {
            throw new Error("Kontrak migrasi registry Wilkerstat tidak terpenuhi");
        }
    } finally {
        await migrationDatabase.$disconnect();
    }
}

void main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
});
