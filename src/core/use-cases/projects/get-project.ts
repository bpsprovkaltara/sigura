import type { ProjectDetail } from "@/core/entities/project";
import type { ProjectRepository } from "@/core/repositories/project-repository";

export function getProjectBySlug(repository: ProjectRepository, slug: string): Promise<ProjectDetail | null> {
  return repository.findBySlug(slug);
}
