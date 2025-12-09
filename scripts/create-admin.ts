import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function createAdmin() {
  try {
    console.log("🔐 Creating admin user...\n");

    const email = "admin@sigura.local";
    const password = "admin123";
    const hashedPassword = await hash(password, 10);

    // Check if admin already exists
    const existingAdmin = await prisma.user.findUnique({
      where: { email },
    });

    if (existingAdmin) {
      console.log("⚠️  Admin user already exists:");
      console.log(`   Email: ${existingAdmin.email}`);
      console.log(`   Name: ${existingAdmin.name}`);
      console.log(`   Role: ${existingAdmin.role}`);
      console.log(`   NIP: ${existingAdmin.nip}`);
      console.log("\n💡 You can login with:");
      console.log(`   Email: ${email}`);
      console.log(`   Password: ${password}`);
      return;
    }

    // Create admin user
    const admin = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name: "Admin SIGURA",
        role: "ADMIN",
        nip: "198888888",
        phone: "081234567890",
        isActive: true,
      },
    });

    console.log("✅ Admin user created successfully!\n");
    console.log("📋 User Details:");
    console.log(`   Email: ${admin.email}`);
    console.log(`   Name: ${admin.name}`);
    console.log(`   Role: ${admin.role}`);
    console.log(`   NIP: ${admin.nip}`);
    console.log("\n🔑 Login Credentials:");
    console.log(`   Email: ${email}`);
    console.log(`   Password: ${password}`);
    console.log("\n🌐 Login URL:");
    console.log(`   http://localhost:3000/login`);
    console.log(`   https://192.168.1.84:3001/login`);
  } catch (error) {
    console.error("\n❌ Failed to create admin user:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

createAdmin();
