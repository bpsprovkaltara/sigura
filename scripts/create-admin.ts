import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient();

async function createAdmin() {
  try {
    console.log("🔐 Creating admin user...\n");

    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;
    const name = process.env.ADMIN_NAME ?? "Administrator SIGURA";
    if (!email || !password || password.length < 12) {
      throw new Error("ADMIN_EMAIL dan ADMIN_PASSWORD (minimal 12 karakter) wajib di-set");
    }
    const hashedPassword = await hashPassword(password, 10);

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
        name,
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
    console.log("   Password: menggunakan ADMIN_PASSWORD dari environment");
  } catch (error) {
    console.error("\n❌ Failed to create admin user:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

createAdmin();
