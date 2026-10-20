import type { Actor } from "@/core/entities/actor";
import { AppError } from "@/core/errors/app-error";

/** Pengelolaan kegiatan (Project) hanya untuk ADMIN. */
export function requireProjectAdmin(actor: Actor): Actor {
  if (actor.role !== "ADMIN") throw new AppError("FORBIDDEN", "Tidak diizinkan");
  return actor;
}
