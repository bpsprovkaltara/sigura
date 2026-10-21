"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentActorOrNull } from "@/application/composition/auth";
import { forms } from "@/application/composition/forms";
import { AppError } from "@/core/errors/app-error";
import { createFormSchema, publishFormVersionSchema, type CreateFormInput, type PublishFormVersionInput } from "./schema";
import { fieldConfigsToSchema } from "./palette";

/** Pesan AppError domain dikembalikan apa adanya; error lain tetap dilempar. */
function failure(error: unknown) {
  if (error instanceof AppError && error.code !== "INTERNAL") return { success: false as const, error: error.message };
  throw error;
}

function invalid(issues: { message: string }[]) {
  return { success: false as const, error: issues[0]?.message ?? "Input tidak valid" };
}

export async function createForm(input: CreateFormInput) {
  const parsed = createFormSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  const { projectId, name, slug, description, location, photosMin, photosMax, enumerator, selfSubmission, enforceArea, geotagPhoto } =
    parsed.data;

  try {
    const { form, projectSlug } = await forms().create(await currentActorOrNull(), {
      projectId,
      name,
      slug,
      description,
      geoConfig: { location, photos: { min: photosMin, max: photosMax }, geotagPhoto, enforceArea },
      modes: { enumerator, selfSubmission },
    });
    revalidatePath(`/kegiatan/${projectSlug ?? undefined}`);
    return { success: true as const, form };
  } catch (error) {
    return failure(error);
  }
}

export async function publishFormVersion(input: PublishFormVersionInput) {
  const parsed = publishFormVersionSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  const { formId, fields } = parsed.data;
  const { schema, uiSchema } = fieldConfigsToSchema(fields);

  try {
    const { version, projectSlug } = await forms().publish(await currentActorOrNull(), {
      formId,
      fieldKeys: fields.map((field) => field.key),
      schema,
      uiSchema,
      builderConfig: fields,
    });
    revalidatePath(`/kegiatan/${projectSlug}`);
    return { success: true as const, version };
  } catch (error) {
    return failure(error);
  }
}

const assignmentInput = z.object({
  formId: z.string().min(1).max(64),
  userId: z.string().min(1).max(64),
  areaCode: z.string().trim().min(1).max(64),
});

export async function createAssignment(input: { formId: string; userId: string; areaCode: string }) {
  // Server Action adalah endpoint POST publik: argumen tidak dijamin sesuai tipe TS.
  const parsed = assignmentInput.safeParse(input);
  if (!parsed.success) return { success: false as const, error: "Input tidak valid" };
  try {
    const { assignment, projectSlug, formSlug } = await forms().assign(await currentActorOrNull(), parsed.data);
    revalidatePath(`/kegiatan/${projectSlug}/${formSlug}/assignments`);
    return { success: true as const, assignment };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteAssignment(id: string) {
  try {
    const { projectSlug } = await forms().unassign(await currentActorOrNull(), id);
    revalidatePath(`/kegiatan/${projectSlug}`);
    return { success: true as const };
  } catch (error) {
    return failure(error);
  }
}
