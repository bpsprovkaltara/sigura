import type { PrismaClient } from "@prisma/client";
import type { Project, ProjectDetail, ProjectSummary } from "@/core/entities/project";
import type { NewProject, ProjectListFilters, ProjectRepository } from "@/core/repositories/project-repository";
import { conflictOnUnique } from "@/infrastructure/database/unique-violation";

const projectSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  status: true,
  periodStart: true,
  periodEnd: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class PrismaProjectRepository implements ProjectRepository {
  constructor(private readonly prisma: PrismaClient) {}

  list(filters: ProjectListFilters): Promise<ProjectSummary[]> {
    return this.prisma.project.findMany({
      where: {
        ...(filters.search ? { name: { contains: filters.search, mode: "insensitive" as const } } : {}),
        ...(filters.status ? { status: filters.status } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: {
        ...projectSelect,
        _count: { select: { forms: true, submissions: true } },
        createdBy: { select: { name: true } },
      },
    });
  }

  searchByName(query: string, take: number): Promise<{ name: string; slug: string }[]> {
    return this.prisma.project.findMany({
      where: { name: { contains: query, mode: "insensitive" } },
      select: { name: true, slug: true },
      take,
    });
  }

  findBySlug(slug: string): Promise<ProjectDetail | null> {
    return this.prisma.project.findUnique({
      where: { slug },
      select: {
        ...projectSelect,
        forms: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            isActive: true,
            createdAt: true,
            _count: { select: { versions: true } },
          },
        },
        _count: { select: { submissions: true } },
      },
    });
  }

  async slugExists(slug: string): Promise<boolean> {
    return (await this.prisma.project.count({ where: { slug } })) > 0;
  }

  create(input: NewProject): Promise<Project> {
    return conflictOnUnique(
      () =>
        this.prisma.project.create({
          data: {
            name: input.name,
            slug: input.slug,
            description: input.description,
            status: input.status,
            createdById: input.createdById,
            members: { create: { userId: input.createdById, role: "MANAGER" } },
          },
          select: projectSelect,
        }),
      "Slug sudah dipakai",
    );
  }
}
