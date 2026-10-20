import type { Actor } from "@/core/entities/actor";
import type { Project } from "@/core/entities/project";
import { AppError } from "@/core/errors/app-error";
import type { ProjectRepository } from "@/core/repositories/project-repository";
import { requireProjectAdmin } from "@/core/services/project-access";

export async function createProject(
  repository: ProjectRepository,
  actor: Actor,
  input: { name: string; slug: string; description?: string },
): Promise<Project> {
  requireProjectAdmin(actor);
  // ponytail: cek lalu create tidak atomik; unique slug di DB tetap menjadi pagar terakhir.
  if (await repository.slugExists(input.slug)) throw new AppError("CONFLICT", "Slug sudah dipakai");
  return repository.create({ ...input, status: "ACTIVE", createdById: actor.id });
}
