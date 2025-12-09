import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function testDatabase() {
  try {
    console.log("🔍 Testing database connection...");

    // Test 1: Count existing records
    const userCount = await prisma.user.count();
    const businessCount = await prisma.business.count();
    const slsCount = await prisma.sLSBoundary.count();

    console.log("\n📊 Current records:");
    console.log(`  - Users: ${userCount}`);
    console.log(`  - Businesses: ${businessCount}`);
    console.log(`  - SLS Boundaries: ${slsCount}`);

    // Test 2: Create a test user (if none exists)
    if (userCount === 0) {
      console.log("\n👤 Creating test user...");
      const testUser = await prisma.user.create({
        data: {
          name: "Test User",
          email: "test@sigura.local",
          password: "$2a$10$abcdefghijklmnopqrstuvwxyz", // hashed password placeholder
          role: "ADMIN",
          nip: "199999999",
        },
      });
      console.log(`  ✅ Created user: ${testUser.name} (${testUser.email})`);
    }

    // Test 3: Fetch all users
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });
    console.log("\n👥 Users in database:");
    users.forEach((user) => {
      console.log(`  - ${user.name} (${user.role}): ${user.email}`);
    });

    console.log("\n✅ Database connection test successful!");
  } catch (error) {
    console.error("\n❌ Database test failed:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

testDatabase();
