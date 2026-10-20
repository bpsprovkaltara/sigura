import type { Actor } from "@/core/entities/actor";
import { AppError } from "@/core/errors/app-error";
import type { FormRepository } from "@/core/repositories/form-repository";

/** Kelola form/assignment: ADMIN, atau ProjectMember ber-role MANAGER di kegiatan itu. */
export async function requireProjectManager(
  repository: FormRepository,
  actor: Actor | null,
  projectId: string,
): Promise<Actor> {
  if (!actor) throw new AppError("FORBIDDEN", "Tidak diizinkan");
  if (actor.role === "ADMIN") return actor;
  if ((await repository.memberRole(actor.id, projectId)) === "MANAGER") return actor;
  throw new AppError("FORBIDDEN", "Tidak diizinkan");
}
