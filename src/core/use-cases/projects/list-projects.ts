import { PROJECT_STATUSES, type ProjectStatus, type ProjectSummary } from "@/core/entities/project";
import type { ProjectRepository } from "@/core/repositories/project-repository";

function isProjectStatus(value: string): value is ProjectStatus {
  return (PROJECT_STATUSES as readonly string[]).includes(value);
}

/** Status yang tidak dikenal diabaikan, bukan ditolak. */
export function listProjects(
  repository: ProjectRepository,
  filters: { search?: string; status?: string } = {},
): Promise<ProjectSummary[]> {
  return repository.list({
    search: filters.search || undefined,
    status: filters.status && isProjectStatus(filters.status) ? filters.status : undefined,
  });
}
