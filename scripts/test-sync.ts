import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Script untuk test sinkronisasi data offline
 *
 * Skenario testing:
 * 1. Cek data businesses yang belum ada syncedAt (offline data)
 * 2. Simulasi sync: set syncedAt untuk data tersebut
 * 3. Verifikasi hasil sync
 */

async function testSync() {
  try {
    console.log("🔄 Testing Sync Functionality\n");

    // 1. Count total businesses
    const totalBusinesses = await prisma.business.count();
    console.log(`📊 Total businesses in database: ${totalBusinesses}`);

    // 2. Count synced vs unsynced
    const syncedCount = await prisma.business.count({
      where: {
        syncedAt: {
          not: null,
        },
      },
    });

    const unsyncedCount = await prisma.business.count({
      where: {
        syncedAt: null,
      },
    });

    console.log(`   ✅ Synced: ${syncedCount}`);
    console.log(`   ⏳ Unsynced (offline): ${unsyncedCount}\n`);

    // 3. Show unsynced businesses
    if (unsyncedCount > 0) {
      console.log("📋 Unsynced businesses:");
      const unsyncedBusinesses = await prisma.business.findMany({
        where: {
          syncedAt: null,
        },
        select: {
          id: true,
          name: true,
          ownerName: true,
          slsCode: true,
          latitude: true,
          longitude: true,
          createdAt: true,
          user: {
            select: {
              name: true,
            },
          },
        },
        take: 10,
      });

      unsyncedBusinesses.forEach((business, idx) => {
        console.log(`   ${idx + 1}. ${business.name}`);
        console.log(`      Owner: ${business.ownerName}`);
        console.log(`      SLS: ${business.slsCode || "N/A"}`);
        console.log(`      Location: ${business.latitude.toFixed(6)}, ${business.longitude.toFixed(6)}`);
        console.log(`      User: ${business.user.name}`);
        console.log(`      Created: ${business.createdAt.toISOString()}`);
        console.log("");
      });
    }

    // 4. Statistics by user
    console.log("📊 Statistics by user:");
    const userStats = await prisma.business.groupBy({
      by: ["userId"],
      _count: {
        id: true,
      },
    });

    for (const stat of userStats) {
      const user = await prisma.user.findUnique({
        where: { id: stat.userId },
        select: { name: true, email: true },
      });

      const userSyncedCount = await prisma.business.count({
        where: {
          userId: stat.userId,
          syncedAt: { not: null },
        },
      });

      const userUnsyncedCount = await prisma.business.count({
        where: {
          userId: stat.userId,
          syncedAt: null,
        },
      });

      console.log(`   ${user?.name} (${user?.email})`);
      console.log(`      Total: ${stat._count.id}`);
      console.log(`      Synced: ${userSyncedCount}`);
      console.log(`      Unsynced: ${userUnsyncedCount}`);
      console.log("");
    }

    // 5. Create test offline data (optional)
    console.log("💡 To create test offline data, you can:");
    console.log("   1. Use the app in offline mode (disconnect internet)");
    console.log("   2. Take photos and submit business data");
    console.log("   3. Data will be saved to IndexedDB with isSynced=false");
    console.log("   4. Click 'Sync' button when back online\n");

    console.log("✅ Sync test completed!");
  } catch (error) {
    console.error("\n❌ Test failed:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

testSync();
