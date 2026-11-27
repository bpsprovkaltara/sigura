import { PrismaClient } from "@prisma/client";
import { basename } from "node:path";

function snake(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/** Slug worktree untuk nama DB (TESTING.md §2): `main` di checkout utama, `snake(basename)` di `.claude/worktrees/<nama>`. */
export function worktreeSlug(cwd = process.cwd(), env: Record<string, string | undefined> = process.env): string {
    if (env.TEST_DB_SLUG) return snake(env.TEST_DB_SLUG);
    const match = cwd.match(/\/\.claude\/worktrees\/([^/]+)/);
    return match ? snake(basename(match[1])) : "main";
}

function configuredLocalUrl(): URL {
    const configured = process.env.TEST_DATABASE_URL;
    if (!configured) {
        throw new Error("TEST_DATABASE_URL wajib menunjuk PostGIS disposable khusus integration test");
    }
    if (process.env.TEST_DATABASE_DISPOSABLE !== "1") {
        throw new Error("TEST_DATABASE_DISPOSABLE=1 wajib untuk mengizinkan perubahan schema test");
    }

    const url = new URL(configured);
    if (!["postgresql:", "postgres:"].includes(url.protocol)) {
        throw new Error("TEST_DATABASE_URL harus memakai protokol PostgreSQL");
    }
    if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
        throw new Error("Integration test hanya boleh memakai PostgreSQL lokal");
    }
    // Prisma accepts connection overrides in query parameters, including host.
    // A test URL must describe its complete target in the authority/path only.
    if (url.search || url.hash) {
        throw new Error("TEST_DATABASE_URL tidak boleh memakai query parameter atau fragment");
    }
    // Tanpa nama database: turunkan dari slug worktree supaya worktree paralel tidak berbagi DB.
    const databaseName = decodeURIComponent(url.pathname.slice(1)) || `sigura_${worktreeSlug()}_test`;
    if (!/^[a-z0-9_]+_test$/.test(databaseName) || databaseName.length > 53) {
        throw new Error("TEST_DATABASE_URL harus memakai nama database aman yang berakhiran _test (maksimal 53 karakter)");
    }
    url.pathname = `/${databaseName}`;
    return url;
}

export function integrationDatabaseUrl(): string {
    return configuredLocalUrl().toString();
}

export function migrationContractDatabaseUrl(): string {
    const url = configuredLocalUrl();
    url.pathname = url.pathname.replace(/_test$/, "_migration_test");
    return url.toString();
}

export async function ensureIntegrationDatabase(): Promise<string> {
    const targetUrl = integrationDatabaseUrl();
    await ensureDatabaseExists(new URL(targetUrl).pathname.slice(1));
    return targetUrl;
}

export async function ensureMigrationContractDatabase(): Promise<string> {
    const targetUrl = migrationContractDatabaseUrl();
    await ensureDatabaseExists(new URL(targetUrl).pathname.slice(1));
    return targetUrl;
}

async function ensureDatabaseExists(databaseName: string): Promise<void> {
    // Database target bisa belum ada; buat lewat database `postgres` di server yang sama.
    const adminTarget = configuredLocalUrl();
    adminTarget.pathname = "/postgres";
    const adminUrl = adminTarget.toString();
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
