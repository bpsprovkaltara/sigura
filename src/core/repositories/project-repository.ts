import type { Project, ProjectDetail, ProjectStatus, ProjectSummary } from "@/core/entities/project";

export interface ProjectListFilters {
  search?: string;
  status?: ProjectStatus;
}

export interface NewProject {
  name: string;
  slug: string;
  description?: string;
  status: ProjectStatus;
  /** Pembuat sekaligus ditambahkan sebagai ProjectMember ber-role MANAGER. */
  createdById: string;
}

export interface ProjectRepository {
  list(filters: ProjectListFilters): Promise<ProjectSummary[]>;
  findBySlug(slug: string): Promise<ProjectDetail | null>;
  slugExists(slug: string): Promise<boolean>;
  /** Nama mengandung `query` tanpa peka huruf, maksimal `take` baris. */
  searchByName(query: string, take: number): Promise<{ name: string; slug: string }[]>;
  create(input: NewProject): Promise<Project>;
}
