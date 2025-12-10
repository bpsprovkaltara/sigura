import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function testSaveBusinessFlow() {
    console.log("🚀 Starting Business Save Flow Test...");

    // 1. Get a valid user (admin)
    const adminUser = await prisma.user.findFirst({
        where: { email: "admin@sigura.local" },
    });

    if (!adminUser) {
        console.error("❌ Admin user not found. Please run 'npm run db:seed' first.");
        process.exit(1);
    }

    console.log(`👤 Using User: ${adminUser.name} (${adminUser.email})`);

    // 2. Define Mock Data (Simulating Frontend Payload)
    const mockBusinessData = {
        name: "Warung Test Geotagging",
        commercialName: "Warung Test",
        ownerName: "Budi Tester",
        address: "Jl. Testing No. 123",
        category: "UMK" as const, // Cast to enum
        kbli: "47111",
        businessActivity: "Perdagangan Eceran",
        products: "Barang Harian",
        status: "ACTIVE" as const, // Cast to enum
        latitude: -3.3195, // Example lat in Kalimantan/Indonesia
        longitude: 114.5908, // Example long in Kalimantan/Indonesia
        accuracy: 4.5, // High accuracy
        photoBlob: "data:image/jpeg;base64,/9j/4AAQSkZJRg...", // Truncated placeholder
        photoUrl: null,
        slsCode: "65010100010001", // Example SLS Code
        userId: adminUser.id,
        syncedAt: new Date(),
    };

    try {
        // 3. Simulate Save (Prisma Create)
        console.log("💾 Saving business to database...");

        // We strictly use the data shape that validates against the schema
        const savedBusiness = await prisma.business.create({
            data: mockBusinessData,
        });

        console.log("✅ Business created successfully!");
        console.log("   ID:", savedBusiness.id);
        console.log("   Name:", savedBusiness.name);
        console.log("   Coords:", savedBusiness.latitude, savedBusiness.longitude);
        console.log("   SLS Code:", savedBusiness.slsCode);

        // 4. Verification steps
        if (savedBusiness.id && savedBusiness.createdAt) {
            console.log("✅ Verification: Record exists and has timestamp.");
        } else {
            console.error("❌ Verification: Record creation seemed to fail checks.");
        }

        // 5. Cleanup (Optional: comment out if you want to inspect in Studio)
        console.log("🧹 Cleaning up test data...");
        await prisma.business.delete({
            where: { id: savedBusiness.id },
        });
        console.log("✅ Check cleaned up.");

    } catch (error) {
        console.error("❌ Error during save simulation:", error);
    } finally {
        await prisma.$disconnect();
        console.log("🏁 Test finished.");
    }
}

testSaveBusinessFlow();
