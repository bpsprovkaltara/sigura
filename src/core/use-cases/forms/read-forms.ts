import type { AssignedForm, FormWithAssignments, PublishedForm, UserRef } from "@/core/entities/form";
import type { FormRepository } from "@/core/repositories/form-repository";

/** Form aktif + FormVersion terbaru (halaman publik, builder, lapangan). */
export function getPublishedForm(
  repository: FormRepository,
  projectSlug: string,
  formSlug: string,
): Promise<PublishedForm | null> {
  return repository.findPublished(projectSlug, formSlug);
}

export async function getFormForAssignments(
  repository: FormRepository,
  projectSlug: string,
  formSlug: string,
): Promise<{ form: FormWithAssignments; enumerators: UserRef[] } | null> {
  const form = await repository.findWithAssignments(projectSlug, formSlug);
  if (!form) return null;
  return { form, enumerators: await repository.listActiveEnumerators() };
}

/** Form yang di-assign ke user: kegiatan ACTIVE, form aktif, mode enumerator. */
export async function getAssignedForms(repository: FormRepository, userId: string): Promise<AssignedForm[]> {
  const byFormId = new Map<string, AssignedForm>();
  for (const assignment of await repository.listUserAssignments(userId)) {
    const entry = byFormId.get(assignment.formId) ?? { form: assignment.form, areaCodes: [] };
    byFormId.set(assignment.formId, { ...entry, areaCodes: [...entry.areaCodes, assignment.areaCode] });
  }

  return [...byFormId.values()].filter(
    ({ form }) =>
      form.project.status === "ACTIVE" && form.isActive && (form.modes as { enumerator?: boolean } | null)?.enumerator === true,
  );
}
