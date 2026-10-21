import type { Actor } from "@/core/entities/actor";
import {
  createAssignment,
  createForm,
  deleteAssignment,
  publishFormVersion,
} from "@/core/use-cases/forms/manage-forms";
import {
  getAssignedForms,
  getEnumeratorForm,
  getFormForAssignments,
  getPublishedForm,
} from "@/core/use-cases/forms/read-forms";
import { PrismaFormRepository } from "@/infrastructure/database/repositories/forms/prisma-form-repository";
import { PrismaAreaRepository } from "@/infrastructure/database/repositories/spatial/prisma-area-repository";
import { prisma } from "@/lib/prisma";

const repository = new PrismaFormRepository(prisma);
const areas = new PrismaAreaRepository(prisma);

export function forms() {
  return {
    published: (projectSlug: string, formSlug: string) => getPublishedForm(repository, projectSlug, formSlug),
    forAssignments: (projectSlug: string, formSlug: string) => getFormForAssignments(repository, projectSlug, formSlug),
    assignedTo: (userId: string) => getAssignedForms(repository, userId),
    forEnumerator: (userId: string, projectSlug: string, formSlug: string) =>
      getEnumeratorForm(repository, userId, projectSlug, formSlug),
    create: (actor: Actor | null, input: Parameters<typeof createForm>[2]) => createForm(repository, actor, input),
    publish: (actor: Actor | null, input: Parameters<typeof publishFormVersion>[2]) =>
      publishFormVersion(repository, actor, input),
    assign: (actor: Actor | null, input: Parameters<typeof createAssignment>[3]) =>
      createAssignment(repository, areas, actor, input),
    unassign: (actor: Actor | null, id: string) => deleteAssignment(repository, actor, id),
  };
}
