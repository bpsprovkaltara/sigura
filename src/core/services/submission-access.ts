import type { Actor } from "@/core/entities/actor";
import { AppError } from "@/core/errors/app-error";

const REVIEWER_ROLES = new Set(["MANAGER", "REVIEWER"]);

/** Review: ADMIN, atau ProjectMember MANAGER/REVIEWER di kegiatan itu. */
export async function requireReviewer(
  memberRole: (userId: string, projectId: string) => Promise<string | null>,
  actor: Actor | null,
  projectId: string,
): Promise<Actor> {
  if (!actor) throw new AppError("FORBIDDEN", "Tidak diizinkan");
  if (actor.role === "ADMIN") return actor;
  if (REVIEWER_ROLES.has((await memberRole(actor.id, projectId)) ?? "")) return actor;
  throw new AppError("FORBIDDEN", "Tidak diizinkan");
}
