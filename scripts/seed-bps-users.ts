import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { readFileSync } from "fs";
import { TEST_PASSWORD } from "../prisma/test-accounts";

// Akun enumerator sintetis untuk dev/test (TESTING.md §4). Daftar username
// asli tidak lagi ter-track; seed nyata membaca path dan password dari env.
const SYNTHETIC_USERNAMES = Array.from({ length: 5 }, (_, i) => `uji.enumerator${String(i + 1).padStart(2, "0")}`);

export type SeedSource =
    | { kind: "real"; usernames: string[]; password: string; emailDomain: string }
    | { kind: "synthetic"; usernames: string[]; password: string; emailDomain: string }
    | { kind: "skip"; reason: string };

export function parseUsernames(content: string): string[] {
    return content
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
}

export function resolveSeedSource(
    env: Record<string, string | undefined>,
    readFile: (path: string) => string = (path) => readFileSync(path, "utf-8"),
): SeedSource {
    const file = env.BPS_USERNAMES_FILE;
    if (file) {
        const password = env.BPS_USER_PASSWORD;
        if (!password || password.length < 12) {
            throw new Error("BPS_USER_PASSWORD (minimal 12 karakter) wajib di-set bersama BPS_USERNAMES_FILE");
        }
        return { kind: "real", usernames: parseUsernames(readFile(file)), password, emailDomain: "@bps.go.id" };
    }
    if (env.NODE_ENV === "production") {
        return { kind: "skip", reason: "BPS_USERNAMES_FILE tidak di-set; akun sintetis tidak dibuat di production" };
    }
    return { kind: "synthetic", usernames: SYNTHETIC_USERNAMES, password: TEST_PASSWORD, emailDomain: "@test.local" };
}

async function seedBpsUsers() {
    console.log("🚀 Starting BPS users seeding...\n");

    const prisma = new PrismaClient();
    try {
        const source = resolveSeedSource(process.env);
        if (source.kind === "skip") {
            console.log(`⏭️  ${source.reason}`);
            return;
        }
        const { usernames, emailDomain } = source;

        console.log(`📋 Found ${usernames.length} usernames (${source.kind === "real" ? "BPS_USERNAMES_FILE" : "sintetis"})\n`);

        // Hash password once (same for all users).
        const hashedPassword = await hashPassword(source.password, 10);

        let created = 0;
        let skipped = 0;

        for (const username of usernames) {
            const email = `${username}${emailDomain}`;

            // Check if user already exists
            const existingUser = await prisma.user.findUnique({
                where: { email },
            });

            if (existingUser) {
                skipped++;
                continue;
            }

            // Create new user
            await prisma.user.create({
                data: {
                    email,
                    password: hashedPassword,
                    name: username.replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()), // Convert username to readable name
                    role: "ENUMERATOR",
                    isActive: true,
                },
            });
            created++;
        }

        console.log("✅ BPS users seeding completed!\n");
        console.log("📊 Summary:");
        console.log(`   ✨ New users created: ${created}`);
        console.log(`   ⏭️  Users skipped (already exist): ${skipped}`);
        console.log(`   📧 Email format: username${emailDomain}`);
        if (source.kind === "real") {
            console.log("\n⚠️  IMPORTANT: Users should change their passwords after first login!");
        }

    } catch (error) {
        console.error("❌ Failed to seed BPS users:", error);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}

if (import.meta.main) seedBpsUsers();
