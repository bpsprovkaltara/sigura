import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import type { RJSFSchema } from "@rjsf/utils";
import { getPublishedForm } from "@/modules/forms/queries";
import { validateAnswers } from "@/modules/forms/validate";
import { detectAreaWithFallback } from "@/modules/spatial";
import { saveDataUrlImage } from "@/modules/attachments/local-storage";
import type { SubmitEnvelopeInput } from "./schema";

interface GeoConfig {
  location: "required" | "optional" | "none";
  geotagPhoto?: boolean;
  enforceArea?: boolean;
}

export type SubmitResult =
  | { success: true; submissionId: string; areaCode: string | null }
  | { success: false; status: number; error: string; details?: { path: string; message: string }[] };

interface ResolvedSubmission {
  data: Record<string, unknown>; // field foto masih base64 data-url di sini
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  areaCode: string | null;
  wilkerstatVersionCode: string | null;
  hasLocation: boolean;
}

type ResolveResult =
  | { success: true; resolved: ResolvedSubmission }
  | { success: false; status: number; error: string; details?: { path: string; message: string }[] };

function photoKeysOf(schema: RJSFSchema): string[] {
  const properties = (schema.properties ?? {}) as Record<string, RJSFSchema>;
  return Object.entries(properties)
    .filter(([, prop]) => prop.format === "data-url")
    .map(([key]) => key);
}

/**
 * Validasi + deteksi wilayah, TANPA menulis apa pun ke DB — supaya enforcement
 * (assignment, wilayah, geotag) bisa reject sebelum ada side effect.
 */
async function resolveSubmission(
  schema: RJSFSchema,
  geoConfig: GeoConfig,
  input: SubmitEnvelopeInput
): Promise<ResolveResult> {
  const validation = validateAnswers(schema, input.answers);
  if (!validation.valid) {
    return { success: false, status: 400, error: "Jawaban tidak valid", details: validation.errors };
  }

  const hasLocation = input.latitude != null && input.longitude != null;
  if (geoConfig.location === "required" && !hasLocation) {
    return { success: false, status: 400, error: "Lokasi wajib diisi untuk form ini" };
  }

  if (geoConfig.geotagPhoto) {
    const photoKeys = photoKeysOf(schema);
    const hasPhotoValue = photoKeys.some((key) => {
      const value = input.answers[key];
      return typeof value === "string" && value.startsWith("data:image/");
    });
    if (hasPhotoValue && !hasLocation) {
      return { success: false, status: 400, error: "Foto wajib geotag — aktifkan GPS sebelum mengambil foto" };
    }
  }

  let areaCode: string | null = null;
  let wilkerstatVersionCode: string | null = null;
  if (hasLocation) {
    const hit = await detectAreaWithFallback(input.latitude!, input.longitude!);
    areaCode = hit?.areaCode ?? null;
    wilkerstatVersionCode = hit?.wilkerstatVersionCode ?? null;
  }

  return {
    success: true,
    resolved: {
      data: { ...input.answers },
      latitude: input.latitude,
      longitude: input.longitude,
      accuracy: input.accuracy,
      areaCode,
      wilkerstatVersionCode,
      hasLocation,
    },
  };
}

/** Upload foto, tulis Submission + geom + Attachment (+geom/exif per foto) + StatusLog. */
async function persistSubmission(
  schema: RJSFSchema,
  formVersionId: string,
  projectId: string,
  resolved: ResolvedSubmission,
  opts: { mode: "SELF" | "ENUMERATOR"; submittedById: string | null; statusNote: string }
): Promise<{ submissionId: string }> {
  const photoKeys = photoKeysOf(schema);
  const data = { ...resolved.data };
  const photoUrls: string[] = [];
  for (const key of photoKeys) {
    const value = data[key];
    if (typeof value === "string" && value.startsWith("data:image/")) {
      const url = await saveDataUrlImage(value);
      data[key] = url;
      photoUrls.push(url);
    }
  }

  const submission = await prisma.submission.create({
    data: {
      formVersionId,
      projectId,
      data: data as Prisma.InputJsonValue,
      latitude: resolved.latitude,
      longitude: resolved.longitude,
      accuracy: resolved.accuracy,
      areaCode: resolved.areaCode,
      wilkerstatVersionCode: resolved.wilkerstatVersionCode,
      status: "PENDING",
      mode: opts.mode,
      submittedById: opts.submittedById,
    },
  });

  if (resolved.hasLocation) {
    await prisma.$executeRaw`
      UPDATE "Submission" SET geom = ST_SetSRID(ST_MakePoint(${resolved.longitude}, ${resolved.latitude}), 4326)
      WHERE id = ${submission.id}`;
  }

  for (let i = 0; i < photoUrls.length; i++) {
    const attachment = await prisma.attachment.create({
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
    if (resolved.hasLocation) {
      await prisma.$executeRaw`
        UPDATE "Attachment" SET geom = ST_SetSRID(ST_MakePoint(${resolved.longitude}, ${resolved.latitude}), 4326)
        WHERE id = ${attachment.id}`;
    }
  }

  await prisma.statusLog.create({
    data: { submissionId: submission.id, toStatus: "PENDING", note: opts.statusNote },
  });

  return { submissionId: submission.id };
}

/** Submission publik (self-submission, tanpa auth). */
export async function submitPublic(input: SubmitEnvelopeInput): Promise<SubmitResult> {
  const form = await getPublishedForm(input.projectSlug, input.formSlug);
  if (!form) return { success: false, status: 404, error: "Form tidak ditemukan" };
  if (form.project.status !== "ACTIVE") return { success: false, status: 403, error: "Kegiatan tidak aktif" };

  const modes = form.modes as { selfSubmission?: boolean };
  if (!modes.selfSubmission) {
    return { success: false, status: 403, error: "Form ini tidak menerima submission publik" };
  }

  const formVersion = form.versions[0];
  if (!formVersion) return { success: false, status: 404, error: "Form belum dipublish" };

  const schema = formVersion.schema as RJSFSchema;
  const geoConfig = form.geoConfig as unknown as GeoConfig;

  const resolveResult = await resolveSubmission(schema, geoConfig, input);
  if (!resolveResult.success) return resolveResult;

  const { submissionId } = await persistSubmission(schema, formVersion.id, form.project.id, resolveResult.resolved, {
    mode: "SELF",
    submittedById: null,
    statusNote: "Submission publik diterima",
  });

  return { success: true, submissionId, areaCode: resolveResult.resolved.areaCode };
}

/** Submission enumerator (butuh session + Assignment; validasi wilayah ketat bila geoConfig.enforceArea). */
export async function submitEnumerator(input: SubmitEnvelopeInput, userId: string): Promise<SubmitResult> {
  const form = await getPublishedForm(input.projectSlug, input.formSlug);
  if (!form) return { success: false, status: 404, error: "Form tidak ditemukan" };
  if (form.project.status !== "ACTIVE") return { success: false, status: 403, error: "Kegiatan tidak aktif" };

  const modes = form.modes as { enumerator?: boolean };
  if (!modes.enumerator) {
    return { success: false, status: 403, error: "Form ini tidak menerima submission enumerator" };
  }

  const formVersion = form.versions[0];
  if (!formVersion) return { success: false, status: 404, error: "Form belum dipublish" };

  const assignments = await prisma.assignment.findMany({
    where: { userId, formId: form.id },
    select: { areaCode: true },
  });
  if (assignments.length === 0) {
    return { success: false, status: 403, error: "Anda tidak ditugaskan untuk form ini" };
  }

  const schema = formVersion.schema as RJSFSchema;
  const geoConfig = form.geoConfig as unknown as GeoConfig;

  const resolveResult = await resolveSubmission(schema, geoConfig, input);
  if (!resolveResult.success) return resolveResult;

  if (geoConfig.enforceArea) {
    const assignedAreas = new Set(assignments.map((a) => a.areaCode));
    if (!resolveResult.resolved.areaCode || !assignedAreas.has(resolveResult.resolved.areaCode)) {
      return { success: false, status: 403, error: "Titik di luar wilayah yang ditugaskan ke Anda" };
    }
  }

  const { submissionId } = await persistSubmission(schema, formVersion.id, form.project.id, resolveResult.resolved, {
    mode: "ENUMERATOR",
    submittedById: userId,
    statusNote: "Submission enumerator diterima",
  });

  return { success: true, submissionId, areaCode: resolveResult.resolved.areaCode };
}
