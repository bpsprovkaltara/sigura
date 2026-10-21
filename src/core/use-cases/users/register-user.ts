import type { Actor } from "@/core/entities/actor";
import type { UserRecord } from "@/core/entities/user";
import { AppError } from "@/core/errors/app-error";
import type { NewUser, UserRepository } from "@/core/repositories/user-repository";

export interface RegisterUserDeps {
  users: UserRepository;
  hashPassword: (password: string) => Promise<string>;
}

export type RegisterUserInput = Omit<NewUser, "passwordHash"> & { password: string };

/** Hanya ADMIN; email dan NIP unik dicek sebelum password di-hash. */
export async function registerUser(deps: RegisterUserDeps, actor: Actor | null, input: RegisterUserInput): Promise<UserRecord> {
  if (actor?.role !== "ADMIN") throw new AppError("FORBIDDEN", "Tidak diizinkan");
  if (await deps.users.emailExists(input.email)) throw new AppError("CONFLICT", "Email sudah terdaftar", { field: "email" });
  if (input.nip && (await deps.users.nipExists(input.nip))) throw new AppError("CONFLICT", "NIP sudah terdaftar", { field: "nip" });

  const { password, ...user } = input;
  return deps.users.create({ ...user, passwordHash: await deps.hashPassword(password) });
}
