import type { SubmissionFormVersion } from "@/core/entities/form";
import type {
  NewSubmission,
  SubmitEnvelope,
  SubmitFailure,
  SubmitResult,
  SyncSubmitEnvelope,
} from "@/core/entities/submission";
import type { AreaRepository } from "@/core/repositories/area-repository";
import type { FormRepository } from "@/core/repositories/form-repository";
import type { SubmissionGeometryRepository } from "@/core/repositories/submission-geometry-repository";
import type { SubmissionRepository } from "@/core/repositories/submission-repository";
import { detectArea } from "./detect-area";

interface GeoConfig {
  location: "required" | "optional" | "none";
  geotagPhoto?: boolean;
  enforceArea?: boolean;
}

interface FieldSchema {
  format?: string;
}

type Details = { path: string; message: string }[];

/** Validator jawaban JSON Schema (AJV) yang juga dipakai FormRenderer klien. */
export type AnswerValidator = (
  schema: unknown,
  answers: unknown,
  uiSchema?: unknown,
) => { valid: boolean; errors: Details; data?: Record<string, unknown> };

export interface SubmitDeps {
  submissions: Pick<SubmissionRepository, "findByClientId" | "createWithStatusLog">;
  forms: Pick<FormRepository, "findVersionForSubmission" | "assignedAreaCodes">;
  areas: Pick<AreaRepository, "levelsByCode">;
  geometry: SubmissionGeometryRepository;
  validateAnswers: AnswerValidator;
  /** Simpan foto data-url, kembalikan URL publiknya. */
  savePhoto: (dataUrl: string) => Promise<string>;
  /** Hapus foto yang sudah ditulis bila submission tidak jadi tersimpan. */
  deletePhoto: (url: string) => Promise<void>;
}

type CreateResult = Awaited<ReturnType<SubmitDeps["submissions"]["createWithStatusLog"]>>;

/**
 * Foto ditulis sebelum transaksi; bila transaksi gagal atau kalah balapan idempotensi,
 * file dihapus agar tidak tertinggal tanpa baris Attachment. Error asli tetap dilempar.
 */
async function createRemovingOrphans(deps: SubmitDeps, input: NewSubmission): Promise<CreateResult> {
  let result: CreateResult;
  try {
    result = await deps.submissions.createWithStatusLog(input);
  } catch (error) {
    await deletePhotos(deps, input.photoUrls);
    throw error;
  }
  if (result.status !== "created") await deletePhotos(deps, input.photoUrls);
  return result;
}

async function deletePhotos(deps: SubmitDeps, urls: string[]): Promise<void> {
  // Pembersihan best-effort: kegagalan hapus tidak boleh menutupi hasil submit.
  await Promise.allSettled(urls.map((url) => deps.deletePhoto(url)));
}

type Resolved = Omit<NewSubmission, "clientSubmissionId" | "formVersionId" | "projectId" | "mode" | "submittedById" | "photoUrls" | "statusNote">;

function fail(status: number, code: string, retryable: boolean, error: string, details?: Details): SubmitFailure {
  return details ? { success: false, status, code, retryable, error, details } : { success: false, status, code, retryable, error };
}

function isPhoto(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("data:image/");
}

export function photoKeysOf(schema: unknown): string[] {
  const properties = ((schema as { properties?: Record<string, FieldSchema> } | null)?.properties ?? {});
  return Object.entries(properties)
    .filter(([, prop]) => prop?.format === "data-url")
    .map(([key]) => key);
}

export function areaFieldsOf(uiSchema: unknown): { key: string; level: string }[] {
  return Object.entries((uiSchema ?? {}) as Record<string, unknown>).flatMap(([key, fieldUi]) => {
    if (key.startsWith("ui:")) return [];
    const config = fieldUi as { "ui:widget"?: string; "ui:options"?: { areaLevel?: string } } | null;
    if (config?.["ui:widget"] !== "AreaWidget") return [];
    return [{ key, level: config["ui:options"]?.areaLevel ?? "SLS" }];
  });
}

async function invalidAreaAnswers(
  deps: SubmitDeps,
  uiSchema: unknown,
  answers: Record<string, unknown>,
  areaVersionCode?: string,
): Promise<Details | null> {
  const submitted = areaFieldsOf(uiSchema).flatMap(({ key, level }) => {
    const value = answers[key];
    return typeof value === "string" && value ? [{ key, level, code: value }] : [];
  });
  if (submitted.length === 0) return null;
  if (!areaVersionCode) return [{ path: "areaVersionCode", message: "Versi master wilayah wajib dikirim" }];

  const rows = await deps.areas.levelsByCode(areaVersionCode, [...new Set(submitted.map((field) => field.code))]);
  const levelsByCode = new Map(rows.map((row) => [row.code, row.level as string]));
  const details = submitted.flatMap((field) =>
    levelsByCode.get(field.code) === field.level
      ? []
      : [{ path: field.key, message: `Kode wilayah tidak valid untuk level ${field.level} pada versi ${areaVersionCode}` }],
  );
  return details.length === 0 ? null : details;
}

/** Validasi terhadap FormVersion yang dipin, lokasi/geotag, lalu deteksi Area dari titik. */
async function resolveSubmission(
  deps: SubmitDeps,
  version: SubmissionFormVersion,
  input: SubmitEnvelope,
): Promise<{ success: true; resolved: Resolved } | SubmitFailure> {
  const geoConfig = version.form.geoConfig as GeoConfig;
  const uiSchema = version.uiSchema ?? undefined;
  const validation = deps.validateAnswers(version.schema, input.answers, uiSchema);
  if (!validation.valid || !validation.data) {
    return fail(400, "INVALID_ANSWERS", false, "Jawaban tidak valid", validation.errors);
  }

  const areaDetails = await invalidAreaAnswers(deps, uiSchema, validation.data, input.areaVersionCode);
  if (areaDetails) return fail(400, "INVALID_AREA_ANSWER", false, "Jawaban wilayah tidak valid", areaDetails);

  const hasLocation = input.latitude != null && input.longitude != null;
  if (geoConfig.location === "required" && !hasLocation) {
    return fail(400, "LOCATION_REQUIRED", false, "Lokasi wajib diisi untuk form ini");
  }
  if (geoConfig.geotagPhoto && !hasLocation && photoKeysOf(version.schema).some((key) => isPhoto(validation.data?.[key]))) {
    return fail(400, "PHOTO_GEOTAG_REQUIRED", false, "Foto wajib geotag — aktifkan GPS sebelum mengambil foto");
  }

  const hit = hasLocation ? await detectArea(deps.geometry, input.latitude!, input.longitude!) : null;
  return {
    success: true,
    resolved: {
      data: validation.data,
      latitude: input.latitude,
      longitude: input.longitude,
      accuracy: input.accuracy,
      areaCode: hit?.areaCode ?? null,
      wilkerstatVersionCode: hit?.versionCode ?? null,
      answerWilkerstatVersionCode: input.areaVersionCode ?? null,
    },
  };
}

/** Versi diambil dari ID yang dipin envelope, bukan versi terbaru; slug hanya dicocokkan. */
async function findPinnedVersion(
  deps: SubmitDeps,
  input: SubmitEnvelope,
): Promise<{ success: true; version: SubmissionFormVersion } | SubmitFailure> {
  const version = await deps.forms.findVersionForSubmission(input.formVersionId);
  if (!version) return fail(404, "FORM_VERSION_NOT_FOUND", false, "Versi form tidak ditemukan");
  if (version.form.slug !== input.formSlug || version.form.project.slug !== input.projectSlug) {
    return fail(409, "FORM_VERSION_MISMATCH", false, "Versi form tidak cocok dengan kegiatan/form");
  }
  if (!version.form.isActive || version.form.project.status !== "ACTIVE") {
    return fail(403, "FORM_INACTIVE", true, "Kegiatan atau form tidak aktif");
  }
  return { success: true, version };
}

/** Foto disimpan sebelum transaksi; jawaban menyimpan URL, bukan data-url. */
async function storePhotos(deps: SubmitDeps, schema: unknown, data: Record<string, unknown>) {
  const stored = { ...data };
  const photoUrls: string[] = [];
  for (const key of photoKeysOf(schema)) {
    const value = stored[key];
    if (isPhoto(value)) {
      const url = await deps.savePhoto(value);
      stored[key] = url;
      photoUrls.push(url);
    }
  }
  return { data: stored, photoUrls };
}

function modeEnabled(version: SubmissionFormVersion, mode: "selfSubmission" | "enumerator"): boolean {
  return Boolean((version.form.modes as Record<string, boolean | undefined> | null)?.[mode]);
}

export async function submitPublic(deps: SubmitDeps, input: SubmitEnvelope): Promise<SubmitResult> {
  const found = await findPinnedVersion(deps, input);
  if (!found.success) return found;
  const { version } = found;
  if (!modeEnabled(version, "selfSubmission")) {
    return fail(403, "MODE_DISABLED", true, "Form ini tidak menerima submission publik");
  }

  const result = await resolveSubmission(deps, version, input);
  if (!result.success) return result;
  const photos = await storePhotos(deps, version.schema, result.resolved.data);
  const created = await createRemovingOrphans(deps, {
    ...result.resolved,
    ...photos,
    formVersionId: version.id,
    projectId: version.form.project.id,
    mode: "SELF",
    submittedById: null,
    statusNote: "Submission publik diterima",
  });
  if (created.status !== "created") throw new Error("Submission publik bentrok dengan key idempotensi");
  return { success: true, submissionId: created.id, areaCode: result.resolved.areaCode };
}

/** Replay identik → submission yang sama; ID yang sama untuk FormVersion lain → conflict non-retryable. */
export async function submitEnumerator(deps: SubmitDeps, input: SyncSubmitEnvelope, userId: string): Promise<SubmitResult> {
  const existing = await deps.submissions.findByClientId(userId, input.clientSubmissionId);
  if (existing) {
    if (existing.formVersionId !== input.formVersionId) {
      return fail(409, "IDEMPOTENCY_CONFLICT", false, "ID submission sudah dipakai untuk versi form lain");
    }
    return { success: true, submissionId: existing.id, areaCode: existing.areaCode, duplicate: true };
  }

  const found = await findPinnedVersion(deps, input);
  if (!found.success) return found;
  const { version } = found;
  if (!modeEnabled(version, "enumerator")) {
    return fail(403, "MODE_DISABLED", true, "Form ini tidak menerima submission enumerator");
  }

  const assignedAreas = await deps.forms.assignedAreaCodes(userId, version.form.id);
  if (assignedAreas.length === 0) {
    return fail(403, "ASSIGNMENT_REQUIRED", true, "Anda tidak ditugaskan untuk form ini");
  }

  const result = await resolveSubmission(deps, version, input);
  if (!result.success) return result;
  const { areaCode } = result.resolved;
  if ((version.form.geoConfig as GeoConfig).enforceArea && (!areaCode || !assignedAreas.includes(areaCode))) {
    return fail(403, "OUTSIDE_ASSIGNMENT", true, "Titik di luar wilayah yang ditugaskan ke Anda");
  }

  const photos = await storePhotos(deps, version.schema, result.resolved.data);
  const created = await createRemovingOrphans(deps, {
    ...result.resolved,
    ...photos,
    clientSubmissionId: input.clientSubmissionId,
    formVersionId: version.id,
    projectId: version.form.project.id,
    mode: "ENUMERATOR",
    submittedById: userId,
    statusNote: "Submission enumerator diterima",
  });
  if (created.status === "created") return { success: true, submissionId: created.id, areaCode };

  // Kalah balapan dengan request paralel ber-key sama: kembalikan pemenangnya bila versinya sama,
  // conflict non-retryable bila pemenangnya versi lain (kontrak sama dengan cek awal di atas).
  const winner = await deps.submissions.findByClientId(userId, input.clientSubmissionId);
  if (!winner) throw new Error("Konflik idempotensi submission paralel tanpa pemenang");
  if (winner.formVersionId !== input.formVersionId) {
    return fail(409, "IDEMPOTENCY_CONFLICT", false, "ID submission sudah dipakai untuk versi form lain");
  }
  return { success: true, submissionId: winner.id, areaCode: winner.areaCode, duplicate: true };
}
