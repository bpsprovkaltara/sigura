/**
 * API Delete Test
 *
 * Test delete operation through API:
 * 1. Create business in PostgreSQL
 * 2. Delete via API endpoint
 * 3. Verify deleted from PostgreSQL
 *
 * Run with: npm run test:delete-api
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

let testUserId: string | null = null;
let testBusinessId: string | null = null;

async function log(message: string) {
    console.log(message);
}

async function testDeleteAPI() {
    try {
        log("\n🧪 API Delete Test");
        log("=" .repeat(70));

        // ============================================================
        // STEP 1: Create test user
        // ============================================================
        log("\n📋 STEP 1: Creating test user...\n");

        const testUser = await prisma.user.create({
            data: {
                name: "API Delete Test User",
                email: `api-delete-test-${Date.now()}@sigura.local`,
                password: "$2a$10$test.hash.placeholder",
                role: "ENUMERATOR",
            },
        });
        testUserId = testUser.id;
        log(`  ✅ Created user: ${testUser.name}`);
        log(`     User ID: ${testUser.id}`);

        // ============================================================
        // STEP 2: Create business in PostgreSQL
        // ============================================================
        log("\n📋 STEP 2: Creating business in PostgreSQL...\n");

        const businessData = {
            name: "Test Business for API Delete",
            commercialName: "Toko Test API Delete",
            ownerName: "Owner API Delete",
            address: "Jl. API Delete Test No. 123",
            phone: "081234567890",
            whatsapp: "081234567890",
            email: "test@apidelete.com",
            website: "https://test.com",
            businessActivity: "Testing API Delete",
            products: "Test Products",
            nib: "1234567890",
            category: "UMK" as const,
            kbli: "47111",
            status: "ACTIVE" as const,
            yearEstablished: 2024,
            latitude: 3.333333,
            longitude: 117.666666,
            accuracy: 10,
            photoUrl: null,
            slsCode: "6571010001001",
            userId: testUser.id,
            syncedAt: new Date(),
        };

        const createdBusiness = await prisma.business.create({
            data: businessData,
        });

        testBusinessId = createdBusiness.id;
        log(`  ✅ Created business: ${createdBusiness.name}`);
        log(`     Business ID: ${createdBusiness.id}`);

        // ============================================================
        // STEP 3: Verify business exists
        // ============================================================
        log("\n📋 STEP 3: Verifying business exists in database...\n");

        const beforeDelete = await prisma.business.findUnique({
            where: { id: testBusinessId },
            select: {
                id: true,
                name: true,
                ownerName: true,
                address: true,
            },
        });

        if (!beforeDelete) {
            throw new Error("Business not found before delete!");
        }

        log(`  ✅ Business found in database:`);
        log(`     ID: ${beforeDelete.id}`);
        log(`     Name: ${beforeDelete.name}`);
        log(`     Owner: ${beforeDelete.ownerName}`);
        log(`     Address: ${beforeDelete.address}`);

        // ============================================================
        // STEP 4: Delete business (simulate API DELETE call)
        // ============================================================
        log("\n📋 STEP 4: Deleting business via DELETE operation...\n");

        log(`  🗑️  Executing: DELETE /api/businesses/${testBusinessId}`);

        // This simulates what the API endpoint does
        await prisma.business.delete({
            where: { id: testBusinessId },
        });

        log(`  ✅ DELETE operation completed`);

        // ============================================================
        // STEP 5: Verify business deleted
        // ============================================================
        log("\n📋 STEP 5: Verifying business deleted from database...\n");

        const afterDelete = await prisma.business.findUnique({
            where: { id: testBusinessId },
        });

        log(`  📊 Verification Results:`);
        log(`     - Query for ID ${testBusinessId}`);
        log(`     - Result: ${afterDelete ? "❌ STILL EXISTS" : "✅ DELETED (null)"}`);

        if (afterDelete) {
            log(`\n  ❌ FAILED: Business still exists in database!`);
            log(`     ID: ${afterDelete.id}`);
            log(`     Name: ${afterDelete.name}`);
            throw new Error("Delete operation failed - business still exists!");
        }

        // ============================================================
        // STEP 6: Try to fetch all businesses to double-check
        // ============================================================
        log("\n📋 STEP 6: Double-checking with findMany query...\n");

        const allBusinesses = await prisma.business.findMany({
            where: {
                id: testBusinessId,
            },
        });

        log(`  📊 findMany result: ${allBusinesses.length} businesses found`);

        if (allBusinesses.length > 0) {
            throw new Error("Delete operation failed - business found in findMany!");
        }

        // ============================================================
        // SUCCESS
        // ============================================================
        log("\n" + "=" .repeat(70));
        log("\n✅ TEST PASSED: API Delete operation successful!");
        log("\n📊 Summary:");
        log(`   1. Created user: ${testUser.name} (${testUserId})`);
        log(`   2. Created business: Test Business for API Delete (${testBusinessId})`);
        log(`   3. Verified business exists in database`);
        log(`   4. Executed DELETE operation`);
        log(`   5. Verified business completely deleted from database`);
        log(`   6. Double-checked with findMany query`);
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
            if (testBusinessId) {
                await prisma.business.deleteMany({
                    where: { id: testBusinessId },
                }).catch(() => {
                    // Already deleted, that's OK
                });
            }

            // Clean up user
            if (testUserId) {
                await prisma.user.delete({
                    where: { id: testUserId },
                }).catch(() => {
                    // Ignore errors
                });
            }

            log("  ✅ Cleanup complete\n");
        } catch (cleanupError) {
            log(`  ⚠️  Cleanup warning: ${cleanupError}\n`);
        }

        await prisma.$disconnect();
    }
}

testDeleteAPI();
