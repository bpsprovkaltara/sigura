import { ProjectStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export function listProjects(filters?: { search?: string; status?: string }) {
  const where: Prisma.ProjectWhereInput = {};
  if (filters?.search) where.name = { contains: filters.search, mode: "insensitive" };
  if (filters?.status && filters.status in ProjectStatus) {
    where.status = filters.status as ProjectStatus;
  }

  return prisma.project.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { forms: true, submissions: true } },
      createdBy: { select: { name: true } },
    },
  });
}

export function getProjectBySlug(slug: string) {
  return prisma.project.findUnique({
    where: { slug },
    include: {
      forms: { orderBy: { createdAt: "desc" }, include: { _count: { select: { versions: true } } } },
      _count: { select: { submissions: true } },
    },
  });
}
