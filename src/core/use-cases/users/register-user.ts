import { isInternalRole, type Actor } from "@/core/entities/actor";
import type { UserRecord } from "@/core/entities/user";
import { AppError } from "@/core/errors/app-error";
import type { NewUser, UserRepository } from "@/core/repositories/user-repository";

export interface RegisterUserDeps {
  users: UserRepository;
  hashPassword: (password: string) => Promise<string>;
}

export type RegisterUserInput = Omit<NewUser, "passwordHash"> & { password: string };

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

/** Input berasal dari body JSON: tipe dicek ulang saat runtime, bukan dipercaya dari TypeScript. */
function validate(input: RegisterUserInput): void {
  if (typeof input.email !== "string" || !EMAIL_FORMAT.test(input.email)) {
    throw new AppError("VALIDATION", "Format email tidak valid", { field: "email" });
  }
  if (typeof input.password !== "string" || input.password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError("VALIDATION", `Password minimal ${MIN_PASSWORD_LENGTH} karakter`, { field: "password" });
  }
  if (!isInternalRole(input.role)) throw new AppError("VALIDATION", "Role tidak valid", { field: "role" });
}

/** Hanya ADMIN; input divalidasi, lalu email dan NIP unik dicek sebelum password di-hash. */
export async function registerUser(deps: RegisterUserDeps, actor: Actor | null, input: RegisterUserInput): Promise<UserRecord> {
  if (actor?.role !== "ADMIN") throw new AppError("FORBIDDEN", "Tidak diizinkan");
  validate(input);
  // String kosong berarti "tidak diisi"; disimpan null agar tidak menabrak unique NIP.
  const nip = input.nip || null;
  if (await deps.users.emailExists(input.email)) throw new AppError("CONFLICT", "Email sudah terdaftar", { field: "email" });
  if (nip && (await deps.users.nipExists(nip))) throw new AppError("CONFLICT", "NIP sudah terdaftar", { field: "nip" });

  const { password, ...user } = input;
  return deps.users.create({ ...user, nip, phone: input.phone || null, passwordHash: await deps.hashPassword(password) });
}
