import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Create test offline data (businesses without syncedAt)
 * This simulates data that was saved in offline mode
 */

async function createOfflineData() {
  try {
    console.log("📦 Creating test offline data...\n");

    // Get admin user
    const admin = await prisma.user.findFirst({
      where: {
        role: "ADMIN",
      },
    });

    if (!admin) {
      console.error("❌ No admin user found. Run 'npm run create:admin' first.");
      process.exit(1);
    }

    console.log(`👤 Using user: ${admin.name} (${admin.email})\n`);

    // Sample offline data (simulating data captured in offline mode)
    const offlineBusinesses = [
      {
        name: "Toko Sari Rasa",
        commercialName: "UD Sari Rasa",
        ownerName: "Budi Santoso",
        address: "Jl. Sudirman No. 123, Tanjung Selor",
        category: "UMK" as const,
        kbli: "47111",
        businessActivity: "Perdagangan Eceran",
        products: "Sembako",
        status: "ACTIVE" as const,
        latitude: 2.8374,
        longitude: 117.3645,
        accuracy: 15.5,
        photoBlob: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        slsCode: "65020500020024",
      },
      {
        name: "Warung Makan Bahagia",
        commercialName: "Warung Bahagia",
        ownerName: "Siti Aminah",
        address: "Jl. Pahlawan No. 45, Tanjung Selor",
        category: "UMK" as const,
        kbli: "56101",
        businessActivity: "Penyediaan Makanan dan Minuman",
        products: "Nasi Campur",
        status: "ACTIVE" as const,
        latitude: 2.8380,
        longitude: 117.3650,
        accuracy: 12.3,
        photoBlob: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        slsCode: "65020500020024",
      },
      {
        name: "Bengkel Motor Jaya",
        commercialName: "Jaya Service",
        ownerName: "Ahmad Yani",
        address: "Jl. Gatot Subroto No. 78, Tanjung Selor",
        category: "UMK" as const,
        kbli: "45201",
        businessActivity: "Reparasi Kendaraan Bermotor",
        products: "Jasa Servis Motor",
        status: "ACTIVE" as const,
        latitude: 2.8365,
        longitude: 117.3640,
        accuracy: 18.7,
        photoBlob: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        slsCode: "65020500020024",
      },
    ];

    console.log("Creating offline businesses (without syncedAt):\n");

    const created = [];
    for (const business of offlineBusinesses) {
      const result = await prisma.business.create({
        data: {
          ...business,
          userId: admin.id,
          syncedAt: null, // NULL = offline/unsynced
          createdAt: new Date(Date.now() - Math.random() * 3600000), // Random time in last hour
        },
      });

      created.push(result);
      console.log(`   ✅ ${result.name} (ID: ${result.id})`);
      console.log(`      Owner: ${result.ownerName}`);
      console.log(`      Location: ${result.latitude}, ${result.longitude}`);
      console.log(`      SLS: ${result.slsCode}`);
      console.log(`      syncedAt: ${result.syncedAt} ← OFFLINE (not synced)`);
      console.log("");
    }

    console.log("━".repeat(60));
    console.log(`✅ Created ${created.length} offline businesses\n`);

    console.log("📋 Summary:");
    console.log(`   - These records have syncedAt = NULL`);
    console.log(`   - They simulate data saved in offline mode`);
    console.log(`   - You can now test the sync functionality\n`);

    console.log("🧪 Next steps:");
    console.log("   1. Run: npm run test:sync");
    console.log("   2. Or use the Sync button in the app UI");
    console.log("   3. Verify data gets syncedAt timestamp");
  } catch (error) {
    console.error("\n❌ Failed to create offline data:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

createOfflineData();
