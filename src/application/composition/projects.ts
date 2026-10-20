import { createProject } from "@/core/use-cases/projects/create-project";
import { getProjectBySlug } from "@/core/use-cases/projects/get-project";
import { listProjects } from "@/core/use-cases/projects/list-projects";
import type { Actor } from "@/core/entities/actor";
import { PrismaProjectRepository } from "@/infrastructure/database/repositories/projects/prisma-project-repository";
import { prisma } from "@/lib/prisma";

const repository = new PrismaProjectRepository(prisma);

export function projects() {
  return {
    list: (filters?: Parameters<typeof listProjects>[1]) => listProjects(repository, filters),
    getBySlug: (slug: string) => getProjectBySlug(repository, slug),
    create: (actor: Actor, input: Parameters<typeof createProject>[2]) => createProject(repository, actor, input),
  };
}
