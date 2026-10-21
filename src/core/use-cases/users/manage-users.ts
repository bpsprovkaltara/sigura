import type { Actor } from "@/core/entities/actor";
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

/** Hanya ADMIN; user harus ada sebelum email/NIP baru dicek terhadap user lain. */
export async function updateUser(users: UserRepository, actor: Actor | null, id: string, patch: UserPatch): Promise<UserRecord> {
  requireAdmin(actor);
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
