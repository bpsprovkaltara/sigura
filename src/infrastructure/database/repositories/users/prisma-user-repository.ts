import type { PrismaClient } from "@prisma/client";
import type { UserCredentials, UserDetail, UserRecord } from "@/core/entities/user";
import type { NewUser, UserPatch, UserRepository } from "@/core/repositories/user-repository";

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

  list(): Promise<UserRecord[]> {
    return this.prisma.user.findMany({ select: userSelect, orderBy: { createdAt: "desc" } });
  }

  findById(id: string): Promise<UserDetail | null> {
    return this.prisma.user.findUnique({ where: { id }, select: { ...userSelect, updatedAt: true } });
  }

  update(id: string, patch: UserPatch): Promise<UserRecord> {
    return this.prisma.user.update({ where: { id }, data: patch, select: userSelect });
  }

  async findCredentials(email: string): Promise<UserCredentials | null> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, role: true, isActive: true, password: true },
    });
    if (!user) return null;
    const { password, ...rest } = user;
    return { ...rest, passwordHash: password };
  }
}
