import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const enumeratorPassword = process.env.SEED_ENUMERATOR_PASSWORD;
  if (!adminPassword || !enumeratorPassword || adminPassword.length < 12 || enumeratorPassword.length < 12) {
    throw new Error("SEED_ADMIN_PASSWORD dan SEED_ENUMERATOR_PASSWORD minimal 12 karakter wajib di-set");
  }

  // Create admin user
  const hashedPassword = await hashPassword(adminPassword, 12);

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
  const hashedEnumeratorPassword = await hashPassword(enumeratorPassword, 12);

  const enumerator = await prisma.user.upsert({
    where: { email: "enumerator@bps.go.id" },
    update: {},
    create: {
      email: "enumerator@bps.go.id",
      name: "Petugas Lapangan 1",
      password: hashedEnumeratorPassword,
      role: "ENUMERATOR",
      phone: "082345678901",
      nip: "199001012015011001",
    },
  });

  console.log("Enumerator user created:", enumerator.email);

  console.log("\nSeeding completed!");
  console.log("Credential menggunakan environment dan tidak dicetak ke log.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
