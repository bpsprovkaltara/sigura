import type { Actor } from "@/core/entities/actor";
import type { SearchResult } from "@/core/entities/search";
import { AppError } from "@/core/errors/app-error";
import type { FormRepository } from "@/core/repositories/form-repository";
import type { ProjectRepository } from "@/core/repositories/project-repository";

const LIMIT_PER_TYPE = 6;

export interface QuickSearchDeps {
  projects: Pick<ProjectRepository, "searchByName">;
  forms: Pick<FormRepository, "searchByName">;
}

/** Kegiatan dan form berdasarkan nama; ADMIN saja, sama seperti nav Kegiatan. */
export async function quickSearch(deps: QuickSearchDeps, actor: Actor | null, query: string | null): Promise<SearchResult[]> {
  if (actor?.role !== "ADMIN") throw new AppError("FORBIDDEN", "Tidak diizinkan");
  const q = query?.trim();
  if (!q || q.length < 2) return [];

  const [projects, forms] = await Promise.all([
    deps.projects.searchByName(q, LIMIT_PER_TYPE),
    deps.forms.searchByName(q, LIMIT_PER_TYPE),
  ]);
  return [
    ...projects.map((p) => ({ type: "project" as const, label: p.name, sublabel: "Kegiatan", href: `/kegiatan/${p.slug}` })),
    ...forms.map((f) => ({
      type: "form" as const,
      label: f.name,
      sublabel: f.project.name,
      href: `/kegiatan/${f.project.slug}/${f.slug}/builder`,
    })),
  ];
}
