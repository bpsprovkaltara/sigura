import { describe, expect, test } from "bun:test";
import type { SubmissionFormVersion } from "@/core/entities/form";
import type { NewSubmission, SubmissionRef } from "@/core/entities/submission";
import { submitEnumerator, submitPublic, type SubmitDeps } from "./submit-submission";

const CLIENT_ID = "0b6c1a52-8a3c-4f53-9d2e-1f0f6e0c9a11";

function version(overrides: Partial<SubmissionFormVersion["form"]> = {}, id = "fv1"): SubmissionFormVersion {
  return {
    id,
    schema: { type: "object", properties: { nama: { type: "string" }, foto: { type: "string", format: "data-url" } } },
    uiSchema: { wilayah: { "ui:widget": "AreaWidget", "ui:options": { areaLevel: "SLS" } } },
    form: {
      id: "f1",
      slug: "form-a",
      isActive: true,
      modes: { selfSubmission: true, enumerator: true },
      geoConfig: { location: "optional" },
      project: { id: "p1", slug: "survei", status: "ACTIVE" },
      ...overrides,
    },
  };
}

function fakeDeps(
  options: {
    versions?: SubmissionFormVersion[];
    existing?: SubmissionRef | null;
    raceWinner?: SubmissionRef | null;
    assigned?: string[];
    areaHit?: string | null;
    levels?: { code: string; level: "SLS" }[];
    createFails?: Error;
  } = {},
) {
  const created: NewSubmission[] = [];
  const deleted: string[] = [];
  const validatedAgainst: unknown[] = [];
  const versions = options.versions ?? [version()];
  let lookups = 0;
  const deps: SubmitDeps = {
    submissions: {
      findByClientId: async () => (lookups++ === 0 ? (options.existing ?? null) : (options.raceWinner ?? null)),
      createWithStatusLog: async (input) => {
        created.push(input);
        if (options.createFails) throw options.createFails;
        return options.raceWinner ? { status: "duplicate" } : { status: "created", id: "s-new" };
      },
    },
    forms: {
      findVersionForSubmission: async (id) => versions.find((v) => v.id === id) ?? null,
      assignedAreaCodes: async () => options.assigned ?? ["6501"],
    },
    areas: { levelsByCode: async (_v, codes) => (options.levels ?? []).filter((row) => codes.includes(row.code)) },
    geometry: {
      findActiveVersion: async () => ({ id: "wv", code: "2025.1" }),
      findContainingSls: async () => (options.areaHit === null ? null : { code: options.areaHit ?? "6501", name: "SLS" }),
      writeSubmissionPoint: async () => undefined,
      writeAttachmentPoint: async () => undefined,
    },
    validateAnswers: (schema, answers) => {
      validatedAgainst.push(schema);
      const data = answers as Record<string, unknown>;
      return "status" in data
        ? { valid: false, errors: [{ path: "status", message: "tidak dikenal" }] }
        : { valid: true, errors: [], data: { ...data } };
    },
    savePhoto: async () => "/api/photos/x.jpg",
    deletePhoto: async (url) => {
      deleted.push(url);
    },
  };
  return { deps, created, validatedAgainst, deleted };
}

const envelope = { formVersionId: "fv1", projectSlug: "survei", formSlug: "form-a", answers: { nama: "Ani" } };
const sync = { ...envelope, clientSubmissionId: CLIENT_ID };

describe("submitPublic", () => {
  test("metadata ditetapkan server: SELF, tanpa submitter, versi yang dipin", async () => {
    const { deps, created } = fakeDeps();
    await expect(submitPublic(deps, envelope)).resolves.toEqual({ success: true, submissionId: "s-new", areaCode: null });
    expect(created).toEqual([
      expect.objectContaining({ formVersionId: "fv1", projectId: "p1", mode: "SELF", submittedById: null, statusNote: "Submission publik diterima" }),
    ]);
  });

  test("validasi memakai schema FormVersion yang dipin, bukan versi lain", async () => {
    const pinned = version({}, "fv1");
    const latest = { ...version({}, "fv2"), schema: { type: "object", properties: {} } };
    const { deps, validatedAgainst } = fakeDeps({ versions: [pinned, latest] });
    await submitPublic(deps, envelope);
    expect(validatedAgainst).toEqual([pinned.schema]);
  });

  test("penolakan mengembalikan kode, status, dan retryable yang dipakai outbox", async () => {
    const cases: [ReturnType<typeof fakeDeps>, typeof envelope, object][] = [
      [fakeDeps({ versions: [] }), envelope, { status: 404, code: "FORM_VERSION_NOT_FOUND", retryable: false }],
      [fakeDeps(), { ...envelope, formSlug: "lain" }, { status: 409, code: "FORM_VERSION_MISMATCH", retryable: false }],
      [fakeDeps({ versions: [version({ isActive: false })] }), envelope, { status: 403, code: "FORM_INACTIVE", retryable: true }],
      [fakeDeps({ versions: [version({ modes: { enumerator: true } })] }), envelope, { status: 403, code: "MODE_DISABLED", error: "Form ini tidak menerima submission publik" }],
      [fakeDeps(), { ...envelope, answers: { status: "APPROVED" } }, { status: 400, code: "INVALID_ANSWERS", details: [{ path: "status", message: "tidak dikenal" }] }],
      [fakeDeps({ versions: [version({ geoConfig: { location: "required" } })] }), envelope, { status: 400, code: "LOCATION_REQUIRED" }],
      [fakeDeps({ versions: [version({ geoConfig: { location: "optional", geotagPhoto: true } })] }), { ...envelope, answers: { foto: "data:image/jpeg;base64,AA" } }, { status: 400, code: "PHOTO_GEOTAG_REQUIRED" }],
      [fakeDeps(), { ...envelope, answers: { wilayah: "6501" } }, { status: 400, code: "INVALID_AREA_ANSWER", details: [{ path: "areaVersionCode", message: "Versi master wilayah wajib dikirim" }] }],
      [fakeDeps(), { ...envelope, answers: { wilayah: "9999" }, areaVersionCode: "2025.1" } as typeof envelope, { status: 400, code: "INVALID_AREA_ANSWER" }],
    ];
    for (const [{ deps, created }, input, expected] of cases) {
      await expect(submitPublic(deps, input)).resolves.toMatchObject({ success: false, ...expected });
      expect(created).toHaveLength(0);
    }
  });

  test("kode wilayah valid pada versi yang dikirim diterima; foto disimpan sebagai URL", async () => {
    const { deps, created } = fakeDeps({ levels: [{ code: "6501", level: "SLS" }] });
    const input = { ...envelope, areaVersionCode: "2025.1", latitude: 3, longitude: 117, answers: { wilayah: "6501", foto: "data:image/jpeg;base64,AA" } };
    await expect(submitPublic(deps, input)).resolves.toMatchObject({ success: true, areaCode: "6501" });
    expect(created[0]).toMatchObject({
      data: { wilayah: "6501", foto: "/api/photos/x.jpg" },
      photoUrls: ["/api/photos/x.jpg"],
      areaCode: "6501",
      wilkerstatVersionCode: "2025.1",
      answerWilkerstatVersionCode: "2025.1",
    });
    expect(input.answers.foto).toBe("data:image/jpeg;base64,AA");
  });
});

describe("submitEnumerator", () => {
  test("replay identik mengembalikan submission yang sama tanpa menulis ulang", async () => {
    const { deps, created } = fakeDeps({ existing: { id: "s-old", formVersionId: "fv1", areaCode: "6501" } });
    await expect(submitEnumerator(deps, sync, "u1")).resolves.toEqual({ success: true, submissionId: "s-old", areaCode: "6501", duplicate: true });
    expect(created).toHaveLength(0);
  });

  test("key sama untuk FormVersion lain → IDEMPOTENCY_CONFLICT non-retryable", async () => {
    const { deps, created } = fakeDeps({ existing: { id: "s-old", formVersionId: "fv-lama", areaCode: null } });
    await expect(submitEnumerator(deps, sync, "u1")).resolves.toMatchObject({ success: false, status: 409, code: "IDEMPOTENCY_CONFLICT", retryable: false });
    expect(created).toHaveLength(0);
  });

  test("kalah balapan paralel → pemenang dikembalikan sebagai duplicate", async () => {
    const { deps } = fakeDeps({ raceWinner: { id: "s-win", formVersionId: "fv1", areaCode: null } });
    await expect(submitEnumerator(deps, sync, "u1")).resolves.toEqual({ success: true, submissionId: "s-win", areaCode: null, duplicate: true });
  });

  test("kalah balapan dari versi lain → 409 IDEMPOTENCY_CONFLICT non-retryable, bukan 500", async () => {
    const { deps } = fakeDeps({ raceWinner: { id: "s-win", formVersionId: "fv-lain", areaCode: null } });
    await expect(submitEnumerator(deps, sync, "u1")).resolves.toMatchObject({
      success: false,
      status: 409,
      code: "IDEMPOTENCY_CONFLICT",
      retryable: false,
    });
  });

  test("duplicate tanpa pemenang yang terbaca → error dilempar (bukan conflict tebakan)", async () => {
    const { deps } = fakeDeps({ raceWinner: null });
    deps.submissions.createWithStatusLog = async () => ({ status: "duplicate" });
    await expect(submitEnumerator(deps, sync, "u1")).rejects.toThrow();
  });

  test("foto yang sudah ditulis dihapus bila kalah balapan atau transaksi gagal", async () => {
    const withPhoto = { ...sync, answers: { nama: "Ani", foto: "data:image/jpeg;base64,AA" } };
    const lost = fakeDeps({ raceWinner: { id: "s-win", formVersionId: "fv1", areaCode: null } });
    await submitEnumerator(lost.deps, withPhoto, "u1");
    expect(lost.deleted).toEqual(["/api/photos/x.jpg"]);

    const failed = fakeDeps({ createFails: new Error("db down") });
    await expect(submitEnumerator(failed.deps, withPhoto, "u1")).rejects.toThrow("db down");
    expect(failed.deleted).toEqual(["/api/photos/x.jpg"]);

    const publicFailed = fakeDeps({ createFails: new Error("db down") });
    await expect(submitPublic(publicFailed.deps, { ...envelope, answers: withPhoto.answers })).rejects.toThrow("db down");
    expect(publicFailed.deleted).toEqual(["/api/photos/x.jpg"]);

    const ok = fakeDeps();
    await submitEnumerator(ok.deps, withPhoto, "u1");
    expect(ok.deleted).toEqual([]);
  });

  test("ENUMERATOR dengan submitter dan clientSubmissionId dari session", async () => {
    const { deps, created } = fakeDeps();
    await expect(submitEnumerator(deps, sync, "u1")).resolves.toEqual({ success: true, submissionId: "s-new", areaCode: null });
    expect(created[0]).toMatchObject({ mode: "ENUMERATOR", submittedById: "u1", clientSubmissionId: CLIENT_ID, statusNote: "Submission enumerator diterima" });
  });

  test("mode, assignment, dan enforceArea ditolak", async () => {
    const enforce = version({ geoConfig: { location: "required", enforceArea: true } });
    const located = { ...sync, latitude: 3, longitude: 117 };
    const cases: [ReturnType<typeof fakeDeps>, typeof sync, object][] = [
      [fakeDeps({ versions: [version({ modes: { selfSubmission: true } })] }), sync, { code: "MODE_DISABLED", error: "Form ini tidak menerima submission enumerator" }],
      [fakeDeps({ assigned: [] }), sync, { status: 403, code: "ASSIGNMENT_REQUIRED", retryable: true }],
      [fakeDeps({ versions: [enforce], areaHit: "6502" }), located, { status: 403, code: "OUTSIDE_ASSIGNMENT", retryable: true }],
      [fakeDeps({ versions: [enforce], areaHit: null }), located, { status: 403, code: "OUTSIDE_ASSIGNMENT" }],
    ];
    for (const [{ deps, created }, input, expected] of cases) {
      await expect(submitEnumerator(deps, input, "u1")).resolves.toMatchObject({ success: false, ...expected });
      expect(created).toHaveLength(0);
    }
    const { deps } = fakeDeps({ versions: [enforce] });
    await expect(submitEnumerator(deps, located, "u1")).resolves.toMatchObject({ success: true, areaCode: "6501" });
  });
});
