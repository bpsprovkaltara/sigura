import { PrismaClient } from "@prisma/client";
import { readFileSync } from "fs";
import { join } from "path";

const prisma = new PrismaClient();

const DEFAULT_PASSWORD = "se2026";
const EMAIL_DOMAIN = "@bps.go.id";

async function seedBpsUsers() {
    console.log("🚀 Starting BPS users seeding...\n");

    try {
        // Read usernames from file
        const usernameFilePath = join(process.cwd(), "bps_username.txt");
        const fileContent = readFileSync(usernameFilePath, "utf-8");
        const usernames = fileContent
            .split("\n")
            .map((line) => line.trim())
            .filter((line) => line.length > 0);

        console.log(`📋 Found ${usernames.length} usernames in bps_username.txt\n`);

        // Hash password once using Bun's native bcrypt (same for all users)
        const hashedPassword = await Bun.password.hash(DEFAULT_PASSWORD, {
            algorithm: "bcrypt",
            cost: 10,
        });

        let created = 0;
        let skipped = 0;

        for (const username of usernames) {
            const email = `${username}${EMAIL_DOMAIN}`;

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
        console.log(`   📧 Email format: username${EMAIL_DOMAIN}`);
        console.log(`   🔑 Default password: ${DEFAULT_PASSWORD}`);
        console.log("\n⚠️  IMPORTANT: Users should change their passwords after first login!");

    } catch (error) {
        console.error("❌ Failed to seed BPS users:", error);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}

seedBpsUsers();
