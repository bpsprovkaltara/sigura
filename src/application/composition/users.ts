import { hash } from "bcrypt";
import type { Actor } from "@/core/entities/actor";
import { registerUser, type RegisterUserInput } from "@/core/use-cases/users/register-user";
import { PrismaUserRepository } from "@/infrastructure/database/repositories/users/prisma-user-repository";
import { prisma } from "@/lib/prisma";

const BCRYPT_COST = 12;
const deps = { users: new PrismaUserRepository(prisma), hashPassword: (password: string) => hash(password, BCRYPT_COST) };

export function users() {
  return {
    register: (actor: Actor | null, input: RegisterUserInput) => registerUser(deps, actor, input),
  };
}
