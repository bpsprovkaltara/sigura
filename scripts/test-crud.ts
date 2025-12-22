/**
 * CRUD Test Script for Business Operations
 *
 * Tests Create, Read, Update, and Delete operations on the businesses table.
 * Run with: npm run test:crud
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface TestResult {
    name: string;
    passed: boolean;
    error?: string;
}

const results: TestResult[] = [];

function log(message: string) {
    console.log(message);
}

function success(testName: string) {
    results.push({ name: testName, passed: true });
    log(`  ✅ ${testName}`);
}

function fail(testName: string, error: string) {
    results.push({ name: testName, passed: false, error });
    log(`  ❌ ${testName}: ${error}`);
}

async function testCRUD() {
    let testUserId: string | null = null;
    let testBusinessId: string | null = null;

    try {
        log("\n🧪 Starting CRUD Tests for Business Operations\n");
        log("=" .repeat(60));

        // ============================================================
        // SETUP: Create test user
        // ============================================================
        log("\n📋 SETUP: Creating test user...\n");

        const testUser = await prisma.user.create({
            data: {
                name: "CRUD Test User",
                email: `crud-test-${Date.now()}@sigura.local`,
                password: "$2a$10$placeholder.hash.for.testing",
                role: "ENUMERATOR",
            },
        });
        testUserId = testUser.id;
        log(`  Created test user: ${testUser.name} (ID: ${testUser.id})\n`);

        // ============================================================
        // TEST 1: CREATE - Add a new business
        // ============================================================
        log("=" .repeat(60));
        log("\n📝 TEST 1: CREATE - Adding new business\n");

        const businessData = {
            name: "Test Business CRUD",
            commercialName: "Toko Test",
            ownerName: "Test Owner",
            address: "Jl. Test No. 123, Tarakan",
            phone: "081234567890",
            whatsapp: "081234567890",
            email: "test@business.com",
            website: "https://test.com",
            businessActivity: "Penjualan Retail",
            products: "Produk Test",
            nib: "1234567890",
            category: "UMK" as const,
            kbli: "47111",
            status: "ACTIVE" as const,
            latitude: 3.3,
            longitude: 117.6,
            accuracy: 10,
            photoUrl: null,
            slsCode: "6571010001001",
            userId: testUser.id,
        };

        try {
            const createdBusiness = await prisma.business.create({
                data: businessData,
            });
            testBusinessId = createdBusiness.id;

            if (createdBusiness.name === businessData.name) {
                success("CREATE: Business created successfully");
                log(`    - Business ID: ${createdBusiness.id}`);
                log(`    - Business Name: ${createdBusiness.name}`);
            } else {
                fail("CREATE: Business created", "Name mismatch");
            }
        } catch (error) {
            fail("CREATE: Business created", String(error));
        }

        // ============================================================
        // TEST 2: READ - Fetch the created business
        // ============================================================
        log("\n" + "=" .repeat(60));
        log("\n📖 TEST 2: READ - Fetching business by ID\n");

        if (testBusinessId) {
            try {
                const fetchedBusiness = await prisma.business.findUnique({
                    where: { id: testBusinessId },
                    include: {
                        user: {
                            select: { id: true, name: true, email: true },
                        },
                    },
                });

                if (fetchedBusiness) {
                    success("READ: Business fetched by ID");
                    log(`    - Found: ${fetchedBusiness.name}`);
                    log(`    - Owner: ${fetchedBusiness.ownerName}`);
                    log(`    - Created by: ${fetchedBusiness.user.name}`);
                } else {
                    fail("READ: Business fetched by ID", "Business not found");
                }
            } catch (error) {
                fail("READ: Business fetched by ID", String(error));
            }

            // Test READ with filters
            try {
                const businessesByUser = await prisma.business.findMany({
                    where: { userId: testUserId! },
                });

                if (businessesByUser.length > 0) {
                    success("READ: Filter businesses by userId");
                    log(`    - Found ${businessesByUser.length} business(es) for user`);
                } else {
                    fail("READ: Filter businesses by userId", "No businesses found for user");
                }
            } catch (error) {
                fail("READ: Filter businesses by userId", String(error));
            }
        }

        // ============================================================
        // TEST 3: UPDATE - Modify the business
        // ============================================================
        log("\n" + "=" .repeat(60));
        log("\n✏️  TEST 3: UPDATE - Modifying business data\n");

        if (testBusinessId) {
            const updateData = {
                name: "Updated Test Business",
                ownerName: "Updated Owner Name",
                status: "INACTIVE" as const,
                address: "Jl. Updated No. 456, Nunukan",
            };

            try {
                const updatedBusiness = await prisma.business.update({
                    where: { id: testBusinessId },
                    data: updateData,
                });

                const allFieldsUpdated =
                    updatedBusiness.name === updateData.name &&
                    updatedBusiness.ownerName === updateData.ownerName &&
                    updatedBusiness.status === updateData.status &&
                    updatedBusiness.address === updateData.address;

                if (allFieldsUpdated) {
                    success("UPDATE: Business fields updated");
                    log(`    - New Name: ${updatedBusiness.name}`);
                    log(`    - New Owner: ${updatedBusiness.ownerName}`);
                    log(`    - New Status: ${updatedBusiness.status}`);
                    log(`    - New Address: ${updatedBusiness.address}`);
                } else {
                    fail("UPDATE: Business fields updated", "Some fields were not updated correctly");
                }
            } catch (error) {
                fail("UPDATE: Business fields updated", String(error));
            }

            // Test partial update
            try {
                const partialUpdate = await prisma.business.update({
                    where: { id: testBusinessId },
                    data: { phone: "089876543210" },
                });

                if (partialUpdate.phone === "089876543210") {
                    success("UPDATE: Partial update (phone only)");
                    log(`    - Updated phone: ${partialUpdate.phone}`);
                } else {
                    fail("UPDATE: Partial update (phone only)", "Phone not updated");
                }
            } catch (error) {
                fail("UPDATE: Partial update (phone only)", String(error));
            }
        }

        // ============================================================
        // TEST 4: DELETE - Remove the business
        // ============================================================
        log("\n" + "=" .repeat(60));
        log("\n🗑️  TEST 4: DELETE - Removing business\n");

        if (testBusinessId) {
            try {
                // First verify business exists
                const beforeDelete = await prisma.business.findUnique({
                    where: { id: testBusinessId },
                });

                if (!beforeDelete) {
                    fail("DELETE: Business exists before delete", "Business not found before delete");
                } else {
                    log(`    - Confirmed business exists: ${beforeDelete.name}`);

                    // Delete the business
                    await prisma.business.delete({
                        where: { id: testBusinessId },
                    });

                    // Verify deletion
                    const afterDelete = await prisma.business.findUnique({
                        where: { id: testBusinessId },
                    });

                    if (afterDelete === null) {
                        success("DELETE: Business removed from database");
                        log(`    - Business ID ${testBusinessId} no longer exists`);
                    } else {
                        fail("DELETE: Business removed from database", "Business still exists after delete");
                    }
                }
            } catch (error) {
                fail("DELETE: Business removed from database", String(error));
            }
        }

        // ============================================================
        // TEST 5: DELETE - Verify cascade doesn't affect other data
        // ============================================================
        log("\n" + "=" .repeat(60));
        log("\n🔗 TEST 5: Verify user still exists after business delete\n");

        if (testUserId) {
            try {
                const userAfterDelete = await prisma.user.findUnique({
                    where: { id: testUserId },
                });

                if (userAfterDelete) {
                    success("CASCADE: User still exists after business delete");
                    log(`    - User: ${userAfterDelete.name} (${userAfterDelete.email})`);
                } else {
                    fail("CASCADE: User still exists after business delete", "User was deleted");
                }
            } catch (error) {
                fail("CASCADE: User still exists after business delete", String(error));
            }
        }

    } catch (error) {
        log(`\n❌ Test setup failed: ${error}`);
    } finally {
        // ============================================================
        // CLEANUP
        // ============================================================
        log("\n" + "=" .repeat(60));
        log("\n🧹 CLEANUP: Removing test data...\n");

        try {
            // Clean up test business if still exists
            if (testBusinessId) {
                await prisma.business.deleteMany({
                    where: { id: testBusinessId },
                });
            }

            // Clean up test user
            if (testUserId) {
                await prisma.user.delete({
                    where: { id: testUserId },
                });
                log("  Removed test user");
            }
        } catch (error) {
            log(`  Warning: Cleanup error (may be OK): ${error}`);
        }

        // ============================================================
        // SUMMARY
        // ============================================================
        log("\n" + "=" .repeat(60));
        log("\n📊 TEST SUMMARY\n");

        const passed = results.filter((r) => r.passed).length;
        const failed = results.filter((r) => !r.passed).length;
        const total = results.length;

        log(`  Total Tests: ${total}`);
        log(`  ✅ Passed: ${passed}`);
        log(`  ❌ Failed: ${failed}`);
        log(`  Success Rate: ${((passed / total) * 100).toFixed(1)}%`);

        if (failed > 0) {
            log("\n  Failed Tests:");
            results
                .filter((r) => !r.passed)
                .forEach((r) => {
                    log(`    - ${r.name}: ${r.error}`);
                });
        }

        log("\n" + "=" .repeat(60));

        await prisma.$disconnect();

        if (failed > 0) {
            process.exit(1);
        }
    }
}

testCRUD();
