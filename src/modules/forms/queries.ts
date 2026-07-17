import { prisma } from "@/lib/prisma";

export function getFormWithVersions(formId: string) {
  return prisma.form.findUnique({
    where: { id: formId },
    include: {
      project: { select: { name: true, slug: true } },
      versions: { orderBy: { version: "desc" } },
    },
  });
}

/** Form + FormVersion terbaru (dipakai halaman publik & submission API). */
export function getPublishedForm(projectSlug: string, formSlug: string) {
  return prisma.form.findFirst({
    where: { slug: formSlug, isActive: true, project: { slug: projectSlug } },
    include: {
      project: { select: { id: true, name: true, slug: true, status: true } },
      versions: { orderBy: { version: "desc" }, take: 1 },
    },
  });
}
