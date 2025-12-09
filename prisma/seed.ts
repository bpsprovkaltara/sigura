import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Create admin user
  const hashedPassword = await hash("admin123", 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@bps.go.id" },
    update: {},
    create: {
      email: "admin@bps.go.id",
      name: "Administrator",
      password: hashedPassword,
      role: "ADMIN",
      phone: "081234567890",
      nip: "198501012009011001",
    },
  });

  console.log("Admin user created:", admin.email);

  // Create sample enumerator
  const enumeratorPassword = await hash("enumerator123", 12);

  const enumerator = await prisma.user.upsert({
    where: { email: "enumerator@bps.go.id" },
    update: {},
    create: {
      email: "enumerator@bps.go.id",
      name: "Petugas Lapangan 1",
      password: enumeratorPassword,
      role: "ENUMERATOR",
      phone: "082345678901",
      nip: "199001012015011001",
    },
  });

  console.log("Enumerator user created:", enumerator.email);

  console.log("\nSeeding completed!");
  console.log("\nDefault credentials:");
  console.log("Admin:");
  console.log("  Email: admin@bps.go.id");
  console.log("  Password: admin123");
  console.log("\nEnumerator:");
  console.log("  Email: enumerator@bps.go.id");
  console.log("  Password: enumerator123");
  console.log("\n⚠️  IMPORTANT: Change these passwords in production!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
