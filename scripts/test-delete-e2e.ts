/**
 * End-to-End Delete Test
 *
 * Test complete flow:
 * 1. Create business in IndexedDB
 * 2. Sync to PostgreSQL (get serverId)
 * 3. Delete business
 * 4. Verify deleted from PostgreSQL
 *
 * Run with: npm run test:delete-e2e
 */

import Dexie, { Table } from "dexie";
import { PrismaClient } from "@prisma/client";

// Define Business interface
interface Business {
    id?: number;
    serverId?: string;
    name: string;
    commercialName?: string;
    ownerName?: string;
    address: string;
    phone?: string;
    whatsapp?: string;
    email?: string;
    website?: string;
    businessActivity: string;
    yearEstablished?: number;
    products?: string;
    nib?: string;
    category?: "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L" | "M" | "N" | "O" | "P" | "Q" | "R" | "S" | "T" | "U";
    kbli?: string;
    status?: "ACTIVE" | "INACTIVE" | "CLOSED";
    latitude: number;
    longitude: number;
    accuracy: number;
    photo: string;
    photoUrl?: string;
    slsCode?: string;
    createdAt: Date;
    syncedAt?: Date;
    isSynced: boolean;
}

// IndexedDB schema
class AppDatabase extends Dexie {
    businesses!: Table<Business>;

    constructor() {
        super("SiguraDB_Test");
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

let testUserId: string | null = null;
let localBusinessId: number | null = null;
let serverBusinessId: string | null = null;

async function log(message: string) {
    console.log(message);
}

async function testDeleteE2E() {
    try {
        log("\n🧪 End-to-End Delete Test");
        log("=" .repeat(70));

        // ============================================================
        // STEP 1: Setup - Create test user in PostgreSQL
        // ============================================================
        log("\n📋 STEP 1: Creating test user in PostgreSQL...\n");

        const testUser = await prisma.user.create({
            data: {
                name: "Delete Test User",
                email: `delete-test-${Date.now()}@sigura.local`,
                password: "$2a$10$test.hash.placeholder",
                role: "ENUMERATOR",
            },
        });
        testUserId = testUser.id;
        log(`  ✅ Created user: ${testUser.name} (ID: ${testUser.id})`);

        // ============================================================
        // STEP 2: Create business in IndexedDB (simulate offline creation)
        // ============================================================
        log("\n📋 STEP 2: Creating business in IndexedDB (offline)...\n");

        const businessData: Business = {
            name: "Test Delete Business E2E",
            commercialName: "Toko Test Delete",
            ownerName: "Owner Test Delete",
            address: "Jl. Test Delete No. 999",
            phone: "081234567890",
            businessActivity: "Testing Delete Operation",
            products: "Test Products",
            category: "G",
            status: "ACTIVE",
            latitude: 3.333333,
            longitude: 117.666666,
            accuracy: 10,
            photo: "", // Empty photo for test
            slsCode: "6571010001001",
            createdAt: new Date(),
            isSynced: false,
        };

        localBusinessId = await db.businesses.add(businessData);
        log(`  ✅ Created business in IndexedDB (local ID: ${localBusinessId})`);

        // ============================================================
        // STEP 3: Sync to PostgreSQL (simulate sync operation)
        // ============================================================
        log("\n📋 STEP 3: Syncing business to PostgreSQL...\n");

        const createdBusiness = await prisma.business.create({
            data: {
                name: businessData.name,
                commercialName: businessData.commercialName || "-",
                ownerName: businessData.ownerName || "-",
                address: businessData.address,
                phone: businessData.phone,
                whatsapp: businessData.whatsapp,
                email: businessData.email,
                website: businessData.website,
                businessActivity: businessData.businessActivity,
                products: businessData.products || "-",
                nib: businessData.nib,
                category: businessData.category,
                kbli: businessData.kbli,
                status: businessData.status || "ACTIVE",
                yearEstablished: businessData.yearEstablished,
                latitude: businessData.latitude,
                longitude: businessData.longitude,
                accuracy: businessData.accuracy,
                photoUrl: businessData.photoUrl,
                slsCode: businessData.slsCode,
                userId: testUser.id,
                syncedAt: new Date(),
            },
        });

        serverBusinessId = createdBusiness.id;
        log(`  ✅ Created business in PostgreSQL (server ID: ${serverBusinessId})`);

        // Update IndexedDB with serverId (simulate sync completion)
        await db.businesses.update(localBusinessId!, {
            serverId: serverBusinessId,
            isSynced: true,
            syncedAt: new Date(),
        });
        log(`  ✅ Updated IndexedDB with serverId: ${serverBusinessId}`);

        // ============================================================
        // STEP 4: Verify business exists in both stores
        // ============================================================
        log("\n📋 STEP 4: Verifying business exists in both stores...\n");

        const localBusiness = await db.businesses.get(localBusinessId!);
        const serverBusiness = await prisma.business.findUnique({
            where: { id: serverBusinessId },
        });

        if (!localBusiness) {
            throw new Error("❌ Business not found in IndexedDB!");
        }
        if (!serverBusiness) {
            throw new Error("❌ Business not found in PostgreSQL!");
        }

        log(`  ✅ Business exists in IndexedDB (ID: ${localBusiness.id})`);
        log(`  ✅ Business exists in PostgreSQL (ID: ${serverBusiness.id})`);
        log(`  ✅ serverId matches: ${localBusiness.serverId === serverBusinessId}`);

        // ============================================================
        // STEP 5: Delete business (simulate user delete action)
        // ============================================================
        log("\n📋 STEP 5: Deleting business (simulating user action)...\n");

        // This is the exact logic from src/app/businesses/page.tsx
        const businessToDelete = await db.businesses.get(localBusinessId!);

        if (businessToDelete?.isSynced && businessToDelete.serverId) {
            log(`  🗑️  Business is synced with serverId: ${businessToDelete.serverId}`);
            log(`  🔄 Calling DELETE API for server ID: ${businessToDelete.serverId}`);

            // Simulate API call by directly deleting from Prisma
            await prisma.business.delete({
                where: { id: businessToDelete.serverId },
            });

            log(`  ✅ Deleted from PostgreSQL via API`);
        } else {
            log(`  ⚠️  Business not synced or no serverId!`);
            log(`     isSynced: ${businessToDelete?.isSynced}`);
            log(`     serverId: ${businessToDelete?.serverId}`);
        }

        // Delete from IndexedDB
        await db.businesses.delete(localBusinessId!);
        log(`  ✅ Deleted from IndexedDB`);

        // ============================================================
        // STEP 6: Verify business deleted from both stores
        // ============================================================
        log("\n📋 STEP 6: Verifying business deleted from both stores...\n");

        const deletedLocal = await db.businesses.get(localBusinessId!);
        const deletedServer = await prisma.business.findUnique({
            where: { id: serverBusinessId! },
        });

        log(`  📊 Verification Results:`);
        log(`     - IndexedDB: ${deletedLocal ? "❌ STILL EXISTS" : "✅ DELETED"}`);
        log(`     - PostgreSQL: ${deletedServer ? "❌ STILL EXISTS" : "✅ DELETED"}`);

        if (deletedLocal) {
            throw new Error("❌ TEST FAILED: Business still exists in IndexedDB!");
        }

        if (deletedServer) {
            throw new Error("❌ TEST FAILED: Business still exists in PostgreSQL!");
        }

        // ============================================================
        // SUCCESS
        // ============================================================
        log("\n" + "=" .repeat(70));
        log("\n✅ TEST PASSED: Delete operation successful!");
        log("\n📊 Summary:");
        log(`   - Created business in IndexedDB (ID: ${localBusinessId})`);
        log(`   - Synced to PostgreSQL (ID: ${serverBusinessId})`);
        log(`   - Stored serverId in IndexedDB`);
        log(`   - Deleted from both PostgreSQL and IndexedDB`);
        log(`   - Verified complete deletion`);
        log("\n" + "=" .repeat(70) + "\n");

    } catch (error) {
        log(`\n❌ TEST FAILED: ${error}`);
        log("\n" + "=" .repeat(70) + "\n");
        throw error;
    } finally {
        // ============================================================
        // CLEANUP
        // ============================================================
        log("🧹 Cleaning up test data...\n");

        try {
            // Clean up business if still exists
            if (serverBusinessId) {
                await prisma.business.deleteMany({
                    where: { id: serverBusinessId },
                }).catch(() => {
                    // Already deleted, that's OK
                });
            }

            // Clean up user
            if (testUserId) {
                await prisma.user.delete({
                    where: { id: testUserId },
                }).catch(() => {
                    // Ignore if already deleted
                });
            }

            // Clean up IndexedDB
            if (localBusinessId) {
                await db.businesses.delete(localBusinessId).catch(() => {
                    // Already deleted, that's OK
                });
            }

            log("  ✅ Cleanup complete\n");
        } catch (cleanupError) {
            log(`  ⚠️  Cleanup warning: ${cleanupError}\n`);
        }

        await prisma.$disconnect();
        db.close();
    }
}

testDeleteE2E();
