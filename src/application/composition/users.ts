import type { Actor } from "@/core/entities/actor";
import type { UserPatch } from "@/core/repositories/user-repository";
import { authenticateUser } from "@/core/use-cases/users/authenticate-user";
import { getUser, listUsers, updateUser } from "@/core/use-cases/users/manage-users";
import { registerUser, type RegisterUserInput } from "@/core/use-cases/users/register-user";
import { PrismaUserRepository } from "@/infrastructure/database/repositories/users/prisma-user-repository";
import { hashPassword, verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

const deps = { users: new PrismaUserRepository(prisma), hashPassword: (password: string) => hashPassword(password) };

export function users() {
  return {
    register: (actor: Actor | null, input: RegisterUserInput) => registerUser(deps, actor, input),
    list: (actor: Actor | null) => listUsers(deps.users, actor),
    get: (actor: Actor | null, id: string) => getUser(deps.users, actor, id),
    update: (actor: Actor | null, id: string, patch: UserPatch) => updateUser(deps.users, actor, id, patch),
    authenticate: (email: string, password: string) => authenticateUser({ users: deps.users, comparePassword: verifyPassword }, email, password),
  };
}
