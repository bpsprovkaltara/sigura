import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

// Client Prisma di-generate dari schema root repo:
//   bun run prisma:generate  (= prisma generate --schema=../../prisma/schema.prisma)
// Satu sumber schema, dua proses (Next.js + service ini) — DATABASE_URL sama.
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
    async onModuleInit() {
        await this.$connect();
    }

    async onModuleDestroy() {
        await this.$disconnect();
    }
}
