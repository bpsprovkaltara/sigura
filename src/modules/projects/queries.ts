import { prisma } from "@/lib/prisma";

export function listProjects() {
  return prisma.project.findMany({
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
