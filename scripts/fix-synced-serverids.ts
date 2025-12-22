/**
 * Fix Synced Business Server IDs
 *
 * Script to populate serverId for businesses that were synced before the serverId field was added.
 * This script fetches businesses from both IndexedDB and PostgreSQL, matches them, and updates
 * the local IndexedDB records with their server IDs.
 *
 * Run with: npm run fix:serverids
 */

import Dexie, { Table } from "dexie";
import { PrismaClient } from "@prisma/client";

// Define Business interface locally
interface Business {
    id?: number;
    serverId?: string;
    name: string;
    latitude: number;
    longitude: number;
    createdAt: Date;
    isSynced: boolean;
    [key: string]: any;
}

// Define IndexedDB schema
class AppDatabase extends Dexie {
    businesses!: Table<Business>;

    constructor() {
        super("SiguraDB");
        this.version(1).stores({
            businesses: "++id, name, category, status, isSynced, createdAt",
        });
        this.version(2).stores({
            businesses: "++id, serverId, name, category, status, isSynced, createdAt",
        });
    }
}

const db = new AppDatabase();
const prisma = new PrismaClient();

async function fixSyncedServerIds() {
    try {
        console.log("\n🔧 Starting Server ID Fix for Synced Businesses\n");
        console.log("=" .repeat(60));

        // Step 1: Get all synced businesses from IndexedDB that don't have serverId
        console.log("\n📋 Step 1: Finding synced businesses without serverId...\n");

        const syncedWithoutServerId = await db.businesses
            .filter((b) => b.isSynced === true && !b.serverId)
            .toArray();

        if (syncedWithoutServerId.length === 0) {
            console.log("✅ No businesses need fixing. All synced businesses have serverIds.");
            return;
        }

        console.log(`  Found ${syncedWithoutServerId.length} synced businesses without serverId`);

        // Step 2: Fetch all businesses from PostgreSQL
        console.log("\n📋 Step 2: Fetching businesses from PostgreSQL...\n");

        const serverBusinesses = await prisma.business.findMany({
            select: {
                id: true,
                name: true,
                latitude: true,
                longitude: true,
                createdAt: true,
                userId: true,
            },
        });

        console.log(`  Found ${serverBusinesses.length} businesses on server`);

        // Step 3: Match and update
        console.log("\n📋 Step 3: Matching and updating...\n");

        let updated = 0;
        let notFound = 0;

        for (const localBusiness of syncedWithoutServerId) {
            // Try to find matching business on server
            // Match by: latitude, longitude, and name (should be unique enough)
            const match = serverBusinesses.find(
                (serverBiz) =>
                    Math.abs(serverBiz.latitude - localBusiness.latitude) < 0.0001 &&
                    Math.abs(serverBiz.longitude - localBusiness.longitude) < 0.0001 &&
                    serverBiz.name === localBusiness.name
            );

            if (match) {
                // Update local business with serverId
                if (localBusiness.id) {
                    await db.businesses.update(localBusiness.id, {
                        serverId: match.id,
                    });
                    console.log(
                        `  ✅ Updated: ${localBusiness.name} (local ID: ${localBusiness.id}, server ID: ${match.id})`
                    );
                    updated++;
                }
            } else {
                console.log(`  ⚠️  No match found for: ${localBusiness.name} (ID: ${localBusiness.id})`);
                notFound++;
            }
        }

        // Step 4: Summary
        console.log("\n" + "=" .repeat(60));
        console.log("\n📊 Summary\n");
        console.log(`  Total synced without serverId: ${syncedWithoutServerId.length}`);
        console.log(`  ✅ Successfully updated: ${updated}`);
        console.log(`  ⚠️  Not found on server: ${notFound}`);

        if (notFound > 0) {
            console.log(
                `\n  Note: ${notFound} businesses were not found on server.`
            );
            console.log("  This could mean:");
            console.log("  - They were deleted from server");
            console.log("  - They were created after server fetch");
            console.log("  - There's a data mismatch\n");
        }

        console.log("\n✅ Server ID fix completed!");
        console.log("=" .repeat(60) + "\n");
    } catch (error) {
        console.error("\n❌ Error fixing server IDs:", error);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
        db.close();
    }
}

fixSyncedServerIds();
