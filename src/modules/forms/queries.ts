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

/** Form + Assignment existing + daftar user ENUMERATOR — dipakai halaman admin assignments. */
export async function getFormForAssignments(projectSlug: string, formSlug: string) {
  const form = await prisma.form.findFirst({
    where: { slug: formSlug, project: { slug: projectSlug } },
    include: {
      project: { select: { id: true, name: true, slug: true } },
      assignments: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!form) return null;

  const enumerators = await prisma.user.findMany({
    where: { role: "ENUMERATOR", isActive: true },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });

  return { form, enumerators };
}

/** Form yang di-assign ke user (mode enumerator, kegiatan aktif) — dipakai halaman (field)/lapangan. */
export async function getAssignedForms(userId: string) {
  const assignments = await prisma.assignment.findMany({
    where: { userId },
    include: { form: { include: { project: { select: { name: true, slug: true, status: true } } } } },
  });

  const byFormId = new Map<string, { form: (typeof assignments)[number]["form"]; areaCodes: string[] }>();
  for (const a of assignments) {
    const entry = byFormId.get(a.formId) ?? { form: a.form, areaCodes: [] };
    entry.areaCodes.push(a.areaCode);
    byFormId.set(a.formId, entry);
  }

  return [...byFormId.values()].filter(
    (e) =>
      e.form.project.status === "ACTIVE" &&
      e.form.isActive &&
      (e.form.modes as { enumerator?: boolean }).enumerator === true
  );
}
