import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import type { RJSFSchema, UiSchema } from "@rjsf/utils";
import { spatial } from "@/application/composition/spatial";
import { validateAnswers } from "@/modules/forms/validate";
import { saveDataUrlImage } from "@/modules/attachments/local-storage";
import type { SubmitEnvelopeInput, SyncSubmitEnvelopeInput } from "./schema";

interface GeoConfig {
  location: "required" | "optional" | "none";
  geotagPhoto?: boolean;
  enforceArea?: boolean;
}

export type SubmitResult =
  | { success: true; submissionId: string; areaCode: string | null; duplicate?: boolean }
  | {
      success: false;
      status: number;
      error: string;
      code?: string;
      retryable?: boolean;
      details?: { path: string; message: string }[];
    };

interface ResolvedSubmission {
  data: Record<string, unknown>;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  areaCode: string | null;
  wilkerstatVersionCode: string | null;
  answerWilkerstatVersionCode: string | null;
  hasLocation: boolean;
}

type ResolveResult =
  | { success: true; resolved: ResolvedSubmission }
  | Extract<SubmitResult, { success: false }>;

function photoKeysOf(schema: RJSFSchema): string[] {
  const properties = (schema.properties ?? {}) as Record<string, RJSFSchema>;
  return Object.entries(properties)
    .filter(([, prop]) => prop.format === "data-url")
    .map(([key]) => key);
}

function areaFieldsOf(uiSchema?: UiSchema) {
  return Object.entries(uiSchema ?? {}).flatMap(([key, fieldUi]) => {
    if (key.startsWith("ui:")) return [];
    const config = fieldUi as { "ui:widget"?: string; "ui:options"?: { areaLevel?: string } };
    if (config["ui:widget"] !== "AreaWidget") return [];
    return [{ key, level: config["ui:options"]?.areaLevel ?? "SLS" }];
  });
}

async function validateAreaAnswers(
  uiSchema: UiSchema | undefined,
  answers: Record<string, unknown>,
  areaVersionCode?: string
): Promise<{ valid: true } | { valid: false; details: { path: string; message: string }[] }> {
  const submittedFields = areaFieldsOf(uiSchema).flatMap(({ key, level }) => {
    const value = answers[key];
    return typeof value === "string" && value ? [{ key, level, code: value }] : [];
  });
  if (submittedFields.length === 0) return { valid: true };
  if (!areaVersionCode) {
    return { valid: false, details: [{ path: "areaVersionCode", message: "Versi master wilayah wajib dikirim" }] };
  }

  const rows = await prisma.area.findMany({
    where: {
      version: { code: areaVersionCode },
      code: { in: [...new Set(submittedFields.map((field) => field.code))] },
    },
    select: { code: true, level: true },
  });
  const levelsByCode = new Map(rows.map((row) => [row.code, row.level]));
  const details = submittedFields.flatMap((field) =>
    levelsByCode.get(field.code) === field.level
      ? []
      : [{ path: field.key, message: `Kode wilayah tidak valid untuk level ${field.level} pada versi ${areaVersionCode}` }]
  );
  return details.length === 0 ? { valid: true } : { valid: false, details };
}

async function resolveSubmission(
  schema: RJSFSchema,
  uiSchema: UiSchema | undefined,
  geoConfig: GeoConfig,
  input: SubmitEnvelopeInput
): Promise<ResolveResult> {
  const validation = validateAnswers(schema, input.answers, uiSchema);
  if (!validation.valid || !validation.data) {
    return {
      success: false,
      status: 400,
      code: "INVALID_ANSWERS",
      retryable: false,
      error: "Jawaban tidak valid",
      details: validation.errors,
    };
  }

  const areaValidation = await validateAreaAnswers(uiSchema, validation.data, input.areaVersionCode);
  if (!areaValidation.valid) {
    return {
      success: false,
      status: 400,
      code: "INVALID_AREA_ANSWER",
      retryable: false,
      error: "Jawaban wilayah tidak valid",
      details: areaValidation.details,
    };
  }

  const hasLocation = input.latitude != null && input.longitude != null;
  if (geoConfig.location === "required" && !hasLocation) {
    return { success: false, status: 400, code: "LOCATION_REQUIRED", retryable: false, error: "Lokasi wajib diisi untuk form ini" };
  }

  if (geoConfig.geotagPhoto) {
    const hasPhotoValue = photoKeysOf(schema).some((key) => {
      const value = validation.data?.[key];
      return typeof value === "string" && value.startsWith("data:image/");
    });
    if (hasPhotoValue && !hasLocation) {
      return {
        success: false,
        status: 400,
        code: "PHOTO_GEOTAG_REQUIRED",
        retryable: false,
        error: "Foto wajib geotag — aktifkan GPS sebelum mengambil foto",
      };
    }
  }

  let areaCode: string | null = null;
  let wilkerstatVersionCode: string | null = null;
  if (hasLocation) {
    const hit = await spatial().detectArea(input.latitude!, input.longitude!);
    areaCode = hit?.areaCode ?? null;
    wilkerstatVersionCode = hit?.versionCode ?? null;
  }

  return {
    success: true,
    resolved: {
      data: validation.data,
      latitude: input.latitude,
      longitude: input.longitude,
      accuracy: input.accuracy,
      areaCode,
      wilkerstatVersionCode,
      answerWilkerstatVersionCode: input.areaVersionCode ?? null,
      hasLocation,
    },
  };
}

async function persistSubmission(
  schema: RJSFSchema,
  formVersionId: string,
  projectId: string,
  resolved: ResolvedSubmission,
  opts: {
    mode: "SELF" | "ENUMERATOR";
    submittedById: string | null;
    clientSubmissionId?: string;
    statusNote: string;
  }
): Promise<{ submissionId: string }> {
  const data = { ...resolved.data };
  const photoUrls: string[] = [];
  for (const key of photoKeysOf(schema)) {
    const value = data[key];
    if (typeof value === "string" && value.startsWith("data:image/")) {
      const url = await saveDataUrlImage(value);
      data[key] = url;
      photoUrls.push(url);
    }
  }

  const point =
    resolved.latitude != null && resolved.longitude != null
      ? { latitude: resolved.latitude, longitude: resolved.longitude }
      : null;
  const geometry = spatial();

  return prisma.$transaction(async (tx) => {
    const submission = await tx.submission.create({
      data: {
        clientSubmissionId: opts.clientSubmissionId,
        formVersionId,
        projectId,
        data: data as Prisma.InputJsonValue,
        latitude: resolved.latitude,
        longitude: resolved.longitude,
        accuracy: resolved.accuracy,
        areaCode: resolved.areaCode,
        wilkerstatVersionCode: resolved.wilkerstatVersionCode,
        answerWilkerstatVersionCode: resolved.answerWilkerstatVersionCode,
        status: "PENDING",
        mode: opts.mode,
        submittedById: opts.submittedById,
      },
    });

    if (point) {
      await geometry.writeSubmissionPoint(tx, submission.id, point.longitude, point.latitude);
    }

    for (let i = 0; i < photoUrls.length; i++) {
      const attachment = await tx.attachment.create({
        data: {
          submissionId: submission.id,
          url: photoUrls[i],
          orderIndex: i,
          exif: resolved.hasLocation
            ? {
                latitude: resolved.latitude,
                longitude: resolved.longitude,
                accuracy: resolved.accuracy,
                capturedAt: new Date().toISOString(),
              }
            : undefined,
        },
      });
      if (point) {
        await geometry.writeAttachmentPoint(tx, attachment.id, point.longitude, point.latitude);
      }
    }

    await tx.statusLog.create({
      data: { submissionId: submission.id, toStatus: "PENDING", note: opts.statusNote },
    });
    return { submissionId: submission.id };
  });
}

async function resolveFormVersion(input: SubmitEnvelopeInput): Promise<
  | { success: true; version: NonNullable<Awaited<ReturnType<typeof findVersion>>> }
  | Extract<SubmitResult, { success: false }>
> {
  const version = await findVersion(input.formVersionId);
  if (!version) {
    return { success: false, status: 404, code: "FORM_VERSION_NOT_FOUND", retryable: false, error: "Versi form tidak ditemukan" };
  }
  if (version.form.slug !== input.formSlug || version.form.project.slug !== input.projectSlug) {
    return { success: false, status: 409, code: "FORM_VERSION_MISMATCH", retryable: false, error: "Versi form tidak cocok dengan kegiatan/form" };
  }
  if (!version.form.isActive || version.form.project.status !== "ACTIVE") {
    return { success: false, status: 403, code: "FORM_INACTIVE", retryable: true, error: "Kegiatan atau form tidak aktif" };
  }
  return { success: true, version };
}

function findVersion(formVersionId: string) {
  return prisma.formVersion.findUnique({
    where: { id: formVersionId },
    include: {
      form: {
        include: { project: { select: { id: true, slug: true, status: true } } },
      },
    },
  });
}

export async function submitPublic(input: SubmitEnvelopeInput): Promise<SubmitResult> {
  const found = await resolveFormVersion(input);
  if (!found.success) return found;
  const { version } = found;
  if (!(version.form.modes as { selfSubmission?: boolean }).selfSubmission) {
    return { success: false, status: 403, code: "MODE_DISABLED", retryable: true, error: "Form ini tidak menerima submission publik" };
  }

  const schema = version.schema as RJSFSchema;
  const uiSchema = (version.uiSchema as UiSchema | null) ?? undefined;
  const resolved = await resolveSubmission(schema, uiSchema, version.form.geoConfig as unknown as GeoConfig, input);
  if (!resolved.success) return resolved;
  const persisted = await persistSubmission(schema, version.id, version.form.project.id, resolved.resolved, {
    mode: "SELF",
    submittedById: null,
    statusNote: "Submission publik diterima",
  });
  return { success: true, submissionId: persisted.submissionId, areaCode: resolved.resolved.areaCode };
}

export async function submitEnumerator(input: SyncSubmitEnvelopeInput, userId: string): Promise<SubmitResult> {
  const existing = await prisma.submission.findUnique({
    where: { submittedById_clientSubmissionId: { submittedById: userId, clientSubmissionId: input.clientSubmissionId } },
    select: { id: true, formVersionId: true, areaCode: true },
  });
  if (existing) {
    if (existing.formVersionId !== input.formVersionId) {
      return { success: false, status: 409, code: "IDEMPOTENCY_CONFLICT", retryable: false, error: "ID submission sudah dipakai untuk versi form lain" };
    }
    return { success: true, submissionId: existing.id, areaCode: existing.areaCode, duplicate: true };
  }

  const found = await resolveFormVersion(input);
  if (!found.success) return found;
  const { version } = found;
  if (!(version.form.modes as { enumerator?: boolean }).enumerator) {
    return { success: false, status: 403, code: "MODE_DISABLED", retryable: true, error: "Form ini tidak menerima submission enumerator" };
  }

  const assignments = await prisma.assignment.findMany({
    where: { userId, formId: version.form.id },
    select: { areaCode: true },
  });
  if (assignments.length === 0) {
    return { success: false, status: 403, code: "ASSIGNMENT_REQUIRED", retryable: true, error: "Anda tidak ditugaskan untuk form ini" };
  }

  const schema = version.schema as RJSFSchema;
  const uiSchema = (version.uiSchema as UiSchema | null) ?? undefined;
  const resolved = await resolveSubmission(schema, uiSchema, version.form.geoConfig as unknown as GeoConfig, input);
  if (!resolved.success) return resolved;

  if ((version.form.geoConfig as unknown as GeoConfig).enforceArea) {
    const assignedAreas = new Set(assignments.map((assignment) => assignment.areaCode));
    if (!resolved.resolved.areaCode || !assignedAreas.has(resolved.resolved.areaCode)) {
      return { success: false, status: 403, code: "OUTSIDE_ASSIGNMENT", retryable: true, error: "Titik di luar wilayah yang ditugaskan ke Anda" };
    }
  }

  try {
    const persisted = await persistSubmission(schema, version.id, version.form.project.id, resolved.resolved, {
      mode: "ENUMERATOR",
      submittedById: userId,
      clientSubmissionId: input.clientSubmissionId,
      statusNote: "Submission enumerator diterima",
    });
    return { success: true, submissionId: persisted.submissionId, areaCode: resolved.resolved.areaCode };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const duplicate = await prisma.submission.findUnique({
        where: { submittedById_clientSubmissionId: { submittedById: userId, clientSubmissionId: input.clientSubmissionId } },
        select: { id: true, formVersionId: true, areaCode: true },
      });
      if (duplicate?.formVersionId === input.formVersionId) {
        return { success: true, submissionId: duplicate.id, areaCode: duplicate.areaCode, duplicate: true };
      }
    }
    throw error;
  }
}
