import { PrismaClient } from "@prisma/client";

const DEFAULT_TEST_DATABASE = "sigura_wilkerstat_test";
const MIGRATION_TEST_DATABASE = "sigura_wilkerstat_migration_test";

function configuredLocalUrl(): URL {
    const configured = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
    if (!configured) {
        throw new Error("DATABASE_URL atau TEST_DATABASE_URL wajib dikonfigurasi");
    }

    const url = new URL(configured);
    if (!["localhost", "127.0.0.1", "::1"].includes(url.hostname)) {
        throw new Error("Integration test hanya boleh memakai PostgreSQL lokal");
    }
    return url;
}

export function integrationDatabaseUrl(): string {
    const url = configuredLocalUrl();
    if (process.env.TEST_DATABASE_URL) {
        const databaseName = decodeURIComponent(url.pathname.slice(1));
        if (!databaseName.endsWith("_test")) {
            throw new Error("TEST_DATABASE_URL harus memakai nama database yang berakhiran _test");
        }
        return url.toString();
    }

    url.pathname = `/${DEFAULT_TEST_DATABASE}`;
    return url.toString();
}

export function migrationContractDatabaseUrl(): string {
    const url = configuredLocalUrl();
    url.pathname = `/${MIGRATION_TEST_DATABASE}`;
    return url.toString();
}

export async function ensureIntegrationDatabase(): Promise<string> {
    const targetUrl = integrationDatabaseUrl();
    if (process.env.TEST_DATABASE_URL) {
        return targetUrl;
    }
    await ensureDatabaseExists(DEFAULT_TEST_DATABASE);
    return targetUrl;
}

export async function ensureMigrationContractDatabase(): Promise<string> {
    await ensureDatabaseExists(MIGRATION_TEST_DATABASE);
    return migrationContractDatabaseUrl();
}

async function ensureDatabaseExists(databaseName: string): Promise<void> {
    const adminUrl = configuredLocalUrl().toString();
    const admin = new PrismaClient({ datasources: { db: { url: adminUrl } } });
    try {
        const existing = await admin.$queryRaw<Array<{ exists: boolean }>>`
            SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = ${databaseName}) AS exists`;
        if (!existing[0]?.exists) {
            if (!/^[a-z0-9_]+$/.test(databaseName)) {
                throw new Error("Nama database test tidak aman");
            }
            await admin.$executeRawUnsafe(`CREATE DATABASE "${databaseName}"`);
        }
    } finally {
        await admin.$disconnect();
    }
}
