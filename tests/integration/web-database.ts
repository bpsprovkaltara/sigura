import { integrationDatabaseUrl } from "../../services/gis/test/integration-database";

/**
 * Arahkan `@/lib/prisma` ke DB integrasi sebelum modul web di-import.
 * Aturan sama dengan GIS (`_test`, lokal, tanpa query, TEST_DATABASE_DISPOSABLE=1);
 * DATABASE_URL dan DIRECT_DATABASE_URL selalu ditimpa agar kedua pool web
 * hanya terhubung ke database disposable.
 * Panggil sebelum `await import(...)` handler; import statis akan memakai URL lama.
 */
export function useWebIntegrationDatabase(): string {
  const url = integrationDatabaseUrl();
  process.env.DATABASE_URL = url;
  process.env.DIRECT_DATABASE_URL = url;
  delete process.env.REDIS_URL; // rate limiter in-memory, tanpa Redis bersama
  return url;
}
