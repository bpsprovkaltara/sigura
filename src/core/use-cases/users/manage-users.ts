import { isInternalRole, type Actor } from "@/core/entities/actor";
import type { UserDetail, UserRecord } from "@/core/entities/user";
import { AppError } from "@/core/errors/app-error";
import type { UserPatch, UserRepository } from "@/core/repositories/user-repository";

function requireAdmin(actor: Actor | null): void {
  if (actor?.role !== "ADMIN") throw new AppError("FORBIDDEN", "Tidak diizinkan");
}

/** ADMIN dan SUPERVISOR boleh melihat daftar user. */
export async function listUsers(users: UserRepository, actor: Actor | null): Promise<UserRecord[]> {
  if (actor?.role !== "ADMIN" && actor?.role !== "SUPERVISOR") throw new AppError("FORBIDDEN", "Tidak diizinkan");
  return users.list();
}

export async function getUser(users: UserRepository, actor: Actor | null, id: string): Promise<UserDetail> {
  requireAdmin(actor);
  const user = await users.findById(id);
  if (!user) throw new AppError("NOT_FOUND", "User tidak ditemukan");
  return user;
}

/** Hanya ADMIN; role divalidasi, lalu user harus ada sebelum email/NIP baru dicek terhadap user lain. */
export async function updateUser(users: UserRepository, actor: Actor | null, id: string, input: UserPatch): Promise<UserRecord> {
  requireAdmin(actor);
  if (input.role !== undefined && !isInternalRole(input.role)) throw new AppError("VALIDATION", "Role tidak valid", { field: "role" });
  // String kosong mengosongkan field; disimpan null agar tidak menabrak unique NIP.
  const patch: UserPatch = {
    ...input,
    ...(input.nip !== undefined && { nip: input.nip || null }),
    ...(input.phone !== undefined && { phone: input.phone || null }),
  };
  const existing = await users.findById(id);
  if (!existing) throw new AppError("NOT_FOUND", "User tidak ditemukan");
  if (patch.email && patch.email !== existing.email && (await users.emailExists(patch.email))) {
    throw new AppError("CONFLICT", "Email sudah terdaftar", { field: "email" });
  }
  if (patch.nip && patch.nip !== existing.nip && (await users.nipExists(patch.nip))) {
    throw new AppError("CONFLICT", "NIP sudah terdaftar", { field: "nip" });
  }
  return users.update(id, patch);
}
