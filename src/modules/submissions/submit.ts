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
}

export type SubmitResult =
  | { success: true; submissionId: string; areaCode: string | null }
  | { success: false; status: number; error: string; details?: { path: string; message: string }[] };

/** Terima submission publik: validasi jawaban, deteksi wilayah, simpan foto, tulis Submission+Attachment+geom. */
export async function submitPublic(input: SubmitEnvelopeInput): Promise<SubmitResult> {
  const form = await getPublishedForm(input.projectSlug, input.formSlug);
  if (!form) return { success: false, status: 404, error: "Form tidak ditemukan" };
  if (form.project.status !== "ACTIVE") return { success: false, status: 403, error: "Kegiatan tidak aktif" };

  const modes = form.modes as { selfSubmission?: boolean };
  if (!modes.selfSubmission) return { success: false, status: 403, error: "Form ini tidak menerima submission publik" };

  const formVersion = form.versions[0];
  if (!formVersion) return { success: false, status: 404, error: "Form belum dipublish" };

  const schema = formVersion.schema as RJSFSchema;
  const validation = validateAnswers(schema, input.answers);
  if (!validation.valid) {
    return { success: false, status: 400, error: "Jawaban tidak valid", details: validation.errors };
  }

  const geoConfig = form.geoConfig as unknown as GeoConfig;
  const hasLocation = input.latitude != null && input.longitude != null;
  if (geoConfig.location === "required" && !hasLocation) {
    return { success: false, status: 400, error: "Lokasi wajib diisi untuk form ini" };
  }

  let areaCode: string | null = null;
  let wilkerstatVersionCode: string | null = null;
  if (hasLocation) {
    const hit = await detectAreaWithFallback(input.latitude!, input.longitude!);
    areaCode = hit?.areaCode ?? null;
    wilkerstatVersionCode = hit?.wilkerstatVersionCode ?? null;
  }

  // Pisahkan field foto (format: data-url) dari jawaban → Attachment terpisah,
  // `data` JSON hanya simpan URL supaya tetap ringan.
  const properties = (schema.properties ?? {}) as Record<string, RJSFSchema>;
  const photoKeys = Object.entries(properties)
    .filter(([, prop]) => prop.format === "data-url")
    .map(([key]) => key);

  const data: Record<string, unknown> = { ...input.answers };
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
      formVersionId: formVersion.id,
      projectId: form.project.id,
      data: data as Prisma.InputJsonValue,
      latitude: input.latitude,
      longitude: input.longitude,
      accuracy: input.accuracy,
      areaCode,
      wilkerstatVersionCode,
      status: "PENDING",
      mode: "SELF",
      submittedById: null,
    },
  });

  if (hasLocation) {
    await prisma.$executeRaw`
      UPDATE "Submission" SET geom = ST_SetSRID(ST_MakePoint(${input.longitude}, ${input.latitude}), 4326)
      WHERE id = ${submission.id}`;
  }

  if (photoUrls.length > 0) {
    await prisma.attachment.createMany({
      data: photoUrls.map((url, i) => ({ submissionId: submission.id, url, orderIndex: i })),
    });
  }

  await prisma.statusLog.create({
    data: { submissionId: submission.id, toStatus: "PENDING", note: "Submission publik diterima" },
  });

  return { success: true, submissionId: submission.id, areaCode };
}
