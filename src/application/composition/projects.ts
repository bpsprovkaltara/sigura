import { createProject } from "@/core/use-cases/projects/create-project";
import { getProjectBySlug } from "@/core/use-cases/projects/get-project";
import { listProjects } from "@/core/use-cases/projects/list-projects";
import { quickSearch } from "@/core/use-cases/search/quick-search";
import { PrismaFormRepository } from "@/infrastructure/database/repositories/forms/prisma-form-repository";
import type { Actor } from "@/core/entities/actor";
import { PrismaProjectRepository } from "@/infrastructure/database/repositories/projects/prisma-project-repository";
import { prisma } from "@/lib/prisma";

const repository = new PrismaProjectRepository(prisma);
const searchDeps = { projects: repository, forms: new PrismaFormRepository(prisma) };

export function projects() {
  return {
    list: (filters?: Parameters<typeof listProjects>[1]) => listProjects(repository, filters),
    getBySlug: (slug: string) => getProjectBySlug(repository, slug),
    create: (actor: Actor, input: Parameters<typeof createProject>[2]) => createProject(repository, actor, input),
    /** Quick-jump Header: kegiatan dan form berdasarkan nama. */
    search: (actor: Actor | null, query: string | null) => quickSearch(searchDeps, actor, query),
  };
}
