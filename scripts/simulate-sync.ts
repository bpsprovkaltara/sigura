import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Simulate sync process: update unsynced businesses to mark them as synced
 * This is what happens when user clicks "Sync" button in the UI
 */

async function simulateSync() {
  try {
    console.log("🔄 Simulating Sync Process...\n");

    // Get all unsynced businesses
    const unsyncedBusinesses = await prisma.business.findMany({
      where: {
        syncedAt: null,
      },
      include: {
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    if (unsyncedBusinesses.length === 0) {
      console.log("✅ No unsynced data found. All data is already synced!\n");
      return;
    }

    console.log(`📦 Found ${unsyncedBusinesses.length} unsynced businesses:\n`);

    unsyncedBusinesses.forEach((business, idx) => {
      console.log(`   ${idx + 1}. ${business.name}`);
      console.log(`      Owner: ${business.ownerName}`);
      console.log(`      User: ${business.user.name}`);
      console.log(`      Created: ${business.createdAt.toISOString()}`);
      console.log(`      SyncedAt: ${business.syncedAt} ← Will be updated`);
      console.log("");
    });

    console.log("━".repeat(60));
    console.log("🔄 Starting sync process...\n");

    const syncedCount = await prisma.business.updateMany({
      where: {
        syncedAt: null,
      },
      data: {
        syncedAt: new Date(),
      },
    });

    console.log(`✅ Successfully synced ${syncedCount.count} businesses!\n`);

    // Show updated records
    console.log("📊 Updated records:");
    const syncedBusinesses = await prisma.business.findMany({
      where: {
        syncedAt: {
          not: null,
        },
      },
      orderBy: {
        syncedAt: "desc",
      },
      take: 5,
      include: {
        user: {
          select: {
            name: true,
          },
        },
      },
    });

    syncedBusinesses.forEach((business, idx) => {
      console.log(`   ${idx + 1}. ${business.name}`);
      console.log(`      Owner: ${business.ownerName}`);
      console.log(`      User: ${business.user.name}`);
      console.log(`      CreatedAt: ${business.createdAt.toISOString()}`);
      console.log(`      SyncedAt: ${business.syncedAt?.toISOString()} ← ✅ SYNCED`);
      console.log("");
    });

    // Final statistics
    const totalBusinesses = await prisma.business.count();
    const totalSynced = await prisma.business.count({
      where: { syncedAt: { not: null } },
    });
    const totalUnsynced = await prisma.business.count({
      where: { syncedAt: null },
    });

    console.log("━".repeat(60));
    console.log("📊 Final Statistics:");
    console.log(`   Total businesses: ${totalBusinesses}`);
    console.log(`   ✅ Synced: ${totalSynced}`);
    console.log(`   ⏳ Unsynced: ${totalUnsynced}`);
    console.log("");

    console.log("✨ Sync simulation completed successfully!");
  } catch (error) {
    console.error("\n❌ Sync simulation failed:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

simulateSync();
