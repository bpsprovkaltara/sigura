/**
 * Daftarkan ApiClient lokal dari GIS_API_KEY di environment.
 * Plaintext key tidak disimpan — hanya SHA-256 keyHash.
 *
 * Tidak memuat .env sendiri. Contoh:
 *   env -u GIS_API_KEY node --env-file=.env ./node_modules/tsx/dist/cli.mjs scripts/create-api-client.ts
 */
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const key = process.env.GIS_API_KEY;
  const name = process.env.GIS_API_CLIENT_NAME?.trim() || "local-dev";

  if (!key || key.length < 16) {
    throw new Error("GIS_API_KEY (minimal 16 karakter) wajib di-set");
  }

  const keyHash = createHash("sha256").update(key).digest("hex");
  const existing = await prisma.apiClient.findUnique({ where: { keyHash } });

  if (existing) {
    const updated = await prisma.apiClient.update({
      where: { keyHash },
      data: { isActive: true, name: existing.name || name },
    });
    console.log(`ApiClient aktif: ${updated.name} (${updated.id})`);
    return;
  }

  const created = await prisma.apiClient.create({
    data: { name, keyHash, isActive: true },
  });
  console.log(`ApiClient dibuat: ${created.name} (${created.id})`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
