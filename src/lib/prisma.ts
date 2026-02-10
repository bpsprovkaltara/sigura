import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Optimal connection pool for 100+ concurrent users
const connectionLimit = parseInt(process.env.DATABASE_CONNECTION_LIMIT || "30", 10);
const poolTimeout = parseInt(process.env.DATABASE_POOL_TIMEOUT || "20", 10);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
    datasources: {
      db: {
        url: process.env.DATABASE_URL + `?connection_limit=${connectionLimit}&pool_timeout=${poolTimeout}`,
      },
    },
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
