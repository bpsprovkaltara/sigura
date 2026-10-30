import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { TEST_ACCOUNTS, TEST_PASSWORD, seedRefusalReason } from "./test-accounts";

// Seed dev/test: akun uji seragam (prisma/test-accounts.ts). Admin produksi
// dibuat lewat scripts/create-admin.ts dari environment, bukan di sini.
async function main() {
  const refusal = seedRefusalReason(process.env);
  if (refusal) {
    throw new Error(`Seed akun uji ditolak: ${refusal}`);
  }

  const prisma = new PrismaClient();
  try {
    const password = await hashPassword(TEST_PASSWORD, 10);
    for (const { email, name, role, nip, isActive } of TEST_ACCOUNTS) {
      // Idempoten: seed ulang mengembalikan akun ke keadaan fixture.
      await prisma.user.upsert({
        where: { email },
        update: { name, role, nip, isActive, password },
        create: { email, name, role, nip, isActive, password },
      });
    }
    console.log(`Akun uji: ${TEST_ACCOUNTS.length} akun @test.local (sandi TEST_PASSWORD).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
