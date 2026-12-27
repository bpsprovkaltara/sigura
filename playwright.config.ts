/**
 * E2E web Playwright: Chromium headless terhadap `next start` di port bebas
 * dengan DB uji `sigura_<slug>_e2e_test` (lihat docs/testing.md).
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";
import { integrationDatabaseUrl, worktreeSlug } from "./tests/support/integration-database";

if (!process.env.TEST_DATABASE_URL) {
    throw new Error("E2E web butuh TEST_DATABASE_URL dan TEST_DATABASE_DISPOSABLE=1; lihat docs/testing.md.");
}
// DB E2E terpisah dari DB integrasi worktree yang sama, jadi keduanya bisa jalan bersamaan.
// Worker mewarisi env lalu memuat config ini lagi, jadi akhiran lama dibuang dulu.
process.env.TEST_DB_SLUG = `${worktreeSlug().replace(/_e2e$/, "")}_e2e`;
const databaseUrl = integrationDatabaseUrl();

// Port dipilih sekali di proses utama; worker mewarisi lewat env.
process.env.E2E_PORT ??= execFileSync(process.execPath, [
    "-e",
    "const s=require('net').createServer().listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})",
])
    .toString()
    .trim();
const baseURL = `http://127.0.0.1:${process.env.E2E_PORT}`;
const build = process.env.E2E_SKIP_BUILD === "1" ? "" : "bun run build && ";

export default defineConfig({
    testDir: "e2e",
    forbidOnly: !!process.env.CI,
    // PW_WORKERS adalah anggaran mesin (TESTING.md §5e); jangan kembali ke default Playwright.
    workers: process.env.CI ? 1 : Number(process.env.PW_WORKERS ?? 2),
    // Run yang macet harus melepas browser slot. Mencakup build dan seed di webServer.
    globalTimeout: 45 * 60_000,
    reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
    use: {
        baseURL,
        // Service worker PWA tidak boleh menyajikan halaman dari cache.
        serviceWorkers: "block",
        trace: "retain-on-failure",
        screenshot: "only-on-failure",
        video: "retain-on-failure",
    },
    projects: [
        { name: "setup", testMatch: /\.setup\.ts$/ },
        { name: "chromium", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
    ],
    webServer: {
        command: `bun run test:integration:setup && bun prisma/seed.ts && ${build}bun --bun next start -H 127.0.0.1 -p ${process.env.E2E_PORT}`,
        url: `${baseURL}/login`,
        reuseExistingServer: false,
        timeout: 600_000,
        stdout: "pipe",
        env: {
            DATABASE_URL: databaseUrl,
            TEST_DB_SLUG: process.env.TEST_DB_SLUG,
            NEXTAUTH_URL: baseURL,
            NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET ?? randomBytes(32).toString("base64"),
            // Rate limiter in-memory, tanpa Redis bersama.
            REDIS_URL: "",
        },
    },
});
