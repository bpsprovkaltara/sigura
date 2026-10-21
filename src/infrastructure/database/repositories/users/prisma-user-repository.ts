import type { PrismaClient } from "@prisma/client";
import type { UserRecord } from "@/core/entities/user";
import type { NewUser, UserRepository } from "@/core/repositories/user-repository";

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  phone: true,
  nip: true,
  isActive: true,
  createdAt: true,
} as const;

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async emailExists(email: string): Promise<boolean> {
    return (await this.prisma.user.count({ where: { email } })) > 0;
  }

  async nipExists(nip: string): Promise<boolean> {
    return (await this.prisma.user.count({ where: { nip } })) > 0;
  }

  create({ passwordHash, ...input }: NewUser): Promise<UserRecord> {
    return this.prisma.user.create({ data: { ...input, password: passwordHash }, select: userSelect });
  }
}
