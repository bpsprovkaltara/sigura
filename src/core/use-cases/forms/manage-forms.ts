import type { Actor } from "@/core/entities/actor";
import type { Assignment, Form, FormVersion } from "@/core/entities/form";
import { AppError } from "@/core/errors/app-error";
import type { AreaRepository } from "@/core/repositories/area-repository";
import type { FormRepository, NewForm } from "@/core/repositories/form-repository";
import { requireProjectManager } from "@/core/services/form-access";

export async function createForm(
  repository: FormRepository,
  actor: Actor | null,
  input: NewForm,
): Promise<{ form: Form; projectSlug: string | null }> {
  await requireProjectManager(repository, actor, input.projectId);
  if (await repository.formSlugExists(input.projectId, input.slug)) {
    throw new AppError("CONFLICT", "Slug sudah dipakai di kegiatan ini");
  }
  const form = await repository.createForm(input);
  return { form, projectSlug: await repository.projectSlug(input.projectId) };
}

/** Publish selalu membuat FormVersion baru (nomor terakhir + 1); versi lama tidak disentuh. */
export async function publishFormVersion(
  repository: FormRepository,
  actor: Actor | null,
  input: { formId: string; fieldKeys: string[]; schema: unknown; uiSchema: unknown; builderConfig: unknown },
): Promise<{ version: FormVersion; projectSlug: string }> {
  const form = await repository.findFormRef(input.formId);
  if (!form) throw new AppError("NOT_FOUND", "Form tidak ditemukan");
  const publisher = await requireProjectManager(repository, actor, form.projectId);

  if (new Set(input.fieldKeys).size !== input.fieldKeys.length) {
    throw new AppError("VALIDATION", "Key field tidak boleh duplikat");
  }

  // ponytail: baca-lalu-tulis; @@unique([formId, version]) menolak publish bersamaan.
  const latest = await repository.latestVersionNumber(input.formId);
  const version = await repository.createVersion({
    formId: input.formId,
    version: (latest ?? 0) + 1,
    schema: input.schema,
    uiSchema: input.uiSchema,
    builderConfig: input.builderConfig,
    publishedById: publisher.id,
  });
  return { version, projectSlug: form.projectSlug };
}

/** Assignment mengikat enumerator × form × SLS; kode SLS harus ada di versi Wilkerstat ACTIVE. */
export async function createAssignment(
  repository: FormRepository,
  areas: Pick<AreaRepository, "findActiveVersion" | "levelsByCode">,
  actor: Actor | null,
  input: { formId: string; userId: string; areaCode: string },
): Promise<{ assignment: Assignment; projectSlug: string; formSlug: string }> {
  const form = await repository.findFormRef(input.formId);
  if (!form) throw new AppError("NOT_FOUND", "Form tidak ditemukan");
  await requireProjectManager(repository, actor, form.projectId);

  const role = await repository.userRole(input.userId);
  if (!role) throw new AppError("NOT_FOUND", "User tidak ditemukan");
  if (role !== "ENUMERATOR") throw new AppError("VALIDATION", "Hanya enumerator yang bisa di-assign");

  const active = await areas.findActiveVersion();
  if (!active) throw new AppError("CONFLICT", "Belum ada versi Wilkerstat aktif");
  const [area] = await areas.levelsByCode(active.code, [input.areaCode]);
  if (area?.level !== "SLS") throw new AppError("VALIDATION", "Kode SLS tidak ditemukan pada versi Wilkerstat aktif");

  if (await repository.assignmentExists(input)) throw new AppError("CONFLICT", "Assignment ini sudah ada");
  return { assignment: await repository.createAssignment(input), projectSlug: form.projectSlug, formSlug: form.formSlug };
}

export async function deleteAssignment(
  repository: FormRepository,
  actor: Actor | null,
  id: string,
): Promise<{ projectSlug: string }> {
  const assignment = await repository.findAssignmentRef(id);
  if (!assignment) throw new AppError("NOT_FOUND", "Assignment tidak ditemukan");
  await requireProjectManager(repository, actor, assignment.projectId);

  await repository.deleteAssignment(id);
  return { projectSlug: assignment.projectSlug };
}
