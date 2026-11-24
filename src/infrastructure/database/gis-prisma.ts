import { PrismaClient } from "@prisma/client";

/**
 * Client Prisma khusus pekerjaan GIS (impor Wilkerstat/tematik, query peta berat).
 *
 * Pool kecil dan terpisah dari `@/lib/prisma` supaya transaksi impor yang panjang
 * tidak menahan koneksi pool web. Membaca DIRECT_DATABASE_URL (koneksi langsung,
 * melewati PgBouncer) dan fallback ke DATABASE_URL bila direct tidak diset —
 * tidak menambah variabel production baru.
 */

/** Batas koneksi pool GIS; web memakai DATABASE_CONNECTION_LIMIT (default 30). */
export const GIS_POOL_SIZE = 5;
const POOL_TIMEOUT_SECONDS = 20;

export function gisDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const base = env.DIRECT_DATABASE_URL?.trim() || env.DATABASE_URL?.trim();
  if (!base) {
    throw new Error("DIRECT_DATABASE_URL atau DATABASE_URL wajib dikonfigurasi untuk client GIS");
  }

  const url = new URL(base);
  url.searchParams.set("connection_limit", String(GIS_POOL_SIZE));
  url.searchParams.set("pool_timeout", String(POOL_TIMEOUT_SECONDS));
  return url.toString();
}

export function createGisPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    datasources: { db: { url: gisDatabaseUrl() } },
  });
}

let client: PrismaClient | undefined;

/** Lazy: URL dibaca saat pemakaian pertama, setelah environment siap. */
export function gisPrisma(): PrismaClient {
  client ??= createGisPrismaClient();
  return client;
}
