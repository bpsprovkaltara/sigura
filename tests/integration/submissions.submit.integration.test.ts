import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "../support/bun-compat";
import { PrismaClient } from "@prisma/client";
import { NextRequest } from "next/server";
import { useWebIntegrationDatabase } from "./web-database";

// Characterization test: mengunci perilaku submit/sync yang ADA SEKARANG sebelum
// submit dipindah ke core (T6). Handler asli, session di-mock, DB disposable.

const { getServerSession } = hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));

const slug = "it-submit";
const FAR_POINT = { latitude: -89.5, longitude: -179.5 }; // di luar polygon SLS mana pun
let prisma: PrismaClient;
let publicPost: (req: NextRequest) => Promise<Response>;
let syncPost: (req: NextRequest) => Promise<Response>;
let enumeratorId: string;
let otherEnumeratorId: string;
let projectId: string;
const v: Record<string, string> = {};
let ipCounter = 0;

function request(path: string, body: unknown): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${++ipCounter}` },
    body: JSON.stringify(body),
  });
}

async function call(post: (req: NextRequest) => Promise<Response>, path: string, body: unknown) {
  const response = await post(request(path, body));
  return { status: response.status, body: await response.json() };
}

const submitPublic = (body: unknown) => call(publicPost, "/api/submissions", body);
const sync = (body: unknown) => call(syncPost, "/api/submissions/sync", body);
const asUser = (id: string) => getServerSession.mockResolvedValue({ user: { id, role: "ENUMERATOR" } });

function envelope(version: string, formSlug: string, answers: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return { formVersionId: v[version], projectSlug: slug, formSlug, answers, ...extra };
}

async function cleanup() {
  await prisma.submission.deleteMany({ where: { project: { slug } } });
  await prisma.assignment.deleteMany({ where: { form: { project: { slug } } } });
  await prisma.formVersion.deleteMany({ where: { form: { project: { slug } } } });
  await prisma.form.deleteMany({ where: { project: { slug } } });
  await prisma.project.deleteMany({ where: { slug } });
  await prisma.user.deleteMany({ where: { email: { startsWith: slug } } });
}

beforeAll(async () => {
  prisma = new PrismaClient({ datasources: { db: { url: useWebIntegrationDatabase() } } });
  await cleanup();
  ({ POST: publicPost } = await import("@/app/api/submissions/route"));
  ({ POST: syncPost } = await import("@/app/api/submissions/sync/route"));

  const user = (name: string, role: "ADMIN" | "ENUMERATOR") =>
    prisma.user.create({ data: { email: `${slug}-${name}@example.test`, name, role, password: "x" } });
  const admin = await user("admin", "ADMIN");
  enumeratorId = (await user("enum", "ENUMERATOR")).id;
  otherEnumeratorId = (await user("enum2", "ENUMERATOR")).id;
  projectId = (await prisma.project.create({ data: { name: "IT Submit", slug, status: "ACTIVE", createdById: admin.id } })).id;

  const nama = { type: "object", properties: { nama: { type: "string" } }, required: ["nama"] };
  const both = { open: { enumerator: true, selfSubmission: true }, closed: { enumerator: false, selfSubmission: false } };
  const forms: [string, object, object, Record<string, object | { schema: object; uiSchema?: object }>, boolean][] = [
    // [slug, modes, geoConfig, versions, assign enumerator]
    ["form-a", both.open, { location: "optional" }, {
      a1: { schema: nama },
      a2: { schema: { type: "object", properties: { nama: { type: "string" }, umur: { type: "integer" } }, required: ["nama", "umur"] } },
    }, true],
    ["form-b", both.closed, { location: "none" }, { b1: { schema: nama } }, true],
    ["form-c", both.open, { location: "required", enforceArea: true }, { c1: { schema: nama } }, true],
    ["form-d", both.open, { location: "none" }, {
      d1: {
        schema: { type: "object", properties: { wilayah: { type: "string" } } },
        uiSchema: { wilayah: { "ui:widget": "AreaWidget", "ui:options": { areaLevel: "SLS" } } },
      },
    }, true],
    ["form-e", both.open, { location: "none" }, { e1: { schema: nama } }, false],
  ];
  for (const [formSlug, modes, geoConfig, versions, assign] of forms) {
    const form = await prisma.form.create({ data: { projectId, name: formSlug, slug: formSlug, modes, geoConfig } });
    let number = 0;
    for (const [key, version] of Object.entries(versions)) {
      const { schema, uiSchema } = version as { schema: object; uiSchema?: object };
      v[key] = (await prisma.formVersion.create({ data: { formId: form.id, version: ++number, schema, uiSchema, publishedById: admin.id } })).id;
    }
    if (assign) await prisma.assignment.create({ data: { userId: enumeratorId, formId: form.id, areaCode: "6501010001001" } });
  }
});

afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
  const { prisma: appPrisma } = await import("@/lib/prisma");
  await appPrisma.$disconnect();
});

beforeEach(() => getServerSession.mockReset());

describe("POST /api/submissions (publik)", () => {
  it("menyimpan dengan metadata dari server dan versi yang dipin, bukan versi terbaru", async () => {
    const res = await submitPublic(envelope("a1", "form-a", { nama: "Budi" }));
    expect(res).toEqual({ status: 201, body: { submissionId: expect.any(String), areaCode: null } });

    const row = await prisma.submission.findUniqueOrThrow({ where: { id: res.body.submissionId }, include: { statusLogs: true } });
    expect(row).toMatchObject({
      formVersionId: v.a1,
      projectId,
      status: "PENDING",
      mode: "SELF",
      submittedById: null,
      clientSubmissionId: null,
      data: { nama: "Budi" },
    });
    expect(row.statusLogs).toMatchObject([{ toStatus: "PENDING", note: "Submission publik diterima" }]);
  });

  it("jawaban divalidasi terhadap versi yang dipin", async () => {
    // field milik v2 ditolak oleh v1; v2 menolak jawaban yang cukup untuk v1
    await expect(Promise.resolve(submitPublic(envelope("a1", "form-a", { nama: "Budi", umur: 30 })))).resolves.toMatchObject({
      status: 400,
      body: { error: "Jawaban tidak valid" },
    });
    await expect(Promise.resolve(submitPublic(envelope("a2", "form-a", { nama: "Budi" })))).resolves.toMatchObject({
      status: 400,
      body: { error: "Jawaban tidak valid" },
    });
  });

  it("metadata tidak bisa diselundupkan lewat envelope maupun jawaban", async () => {
    await expect(Promise.resolve(
      submitPublic(envelope("a1", "form-a", { nama: "Budi" }, { status: "APPROVED", projectId: "lain", submittedById: enumeratorId })),
    )).resolves.toMatchObject({ status: 400, body: { error: "Envelope tidak valid" } });
    await expect(Promise.resolve(submitPublic(envelope("a1", "form-a", { nama: "Budi", status: "APPROVED" })))).resolves.toMatchObject({
      status: 400,
      body: { error: "Jawaban tidak valid" },
    });
  });

  it("menolak mode nonaktif dan versi yang tidak cocok dengan form", async () => {
    await expect(Promise.resolve(submitPublic(envelope("b1", "form-b", { nama: "Budi" })))).resolves.toEqual({
      status: 403,
      body: { error: "Form ini tidak menerima submission publik" },
    });
    await expect(Promise.resolve(submitPublic(envelope("a1", "form-b", { nama: "Budi" })))).resolves.toEqual({
      status: 409,
      body: { error: "Versi form tidak cocok dengan kegiatan/form" },
    });
  });
});

describe("POST /api/submissions/sync (enumerator)", () => {
  it("tanpa session → 401", async () => {
    getServerSession.mockResolvedValue(null);
    await expect(Promise.resolve(sync(envelope("a1", "form-a", { nama: "Budi" }, { clientSubmissionId: randomUUID() })))).resolves.toEqual({
      status: 401,
      body: { error: "Tidak diizinkan" },
    });
  });

  it("replay identik mengembalikan submission yang sama; ID sama untuk versi lain → conflict non-retryable", async () => {
    asUser(enumeratorId);
    const clientSubmissionId = randomUUID();
    const body = envelope("a1", "form-a", { nama: "Sari" }, { clientSubmissionId, ...FAR_POINT, accuracy: 5 });

    const first = await sync(body);
    expect(first).toEqual({ status: 201, body: { submissionId: expect.any(String), areaCode: null, duplicate: undefined } });
    await expect(Promise.resolve(sync(body))).resolves.toEqual({
      status: 200,
      body: { submissionId: first.body.submissionId, areaCode: null, duplicate: true },
    });
    await expect(Promise.resolve(sync(envelope("a2", "form-a", { nama: "Sari", umur: 30 }, { clientSubmissionId })))).resolves.toEqual({
      status: 409,
      body: {
        error: "ID submission sudah dipakai untuk versi form lain",
        code: "IDEMPOTENCY_CONFLICT",
        retryable: false,
      },
    });

    const rows = await prisma.submission.findMany({ where: { clientSubmissionId } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      formVersionId: v.a1,
      projectId,
      status: "PENDING",
      mode: "ENUMERATOR",
      submittedById: enumeratorId,
      latitude: FAR_POINT.latitude,
      longitude: FAR_POINT.longitude,
      accuracy: 5,
    });
  });

  it("sync paralel, ID sama, versi berbeda → satu 201 dan satu 409 non-retryable, tidak pernah 500", async () => {
    asUser(enumeratorId);
    for (let round = 0; round < 6; round++) {
      const clientSubmissionId = randomUUID();
      const results = await Promise.all([
        sync(envelope("a1", "form-a", { nama: "Paralel" }, { clientSubmissionId })),
        sync(envelope("a2", "form-a", { nama: "Paralel", umur: 1 }, { clientSubmissionId })),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(results.find((r) => r.status === 409)?.body).toEqual({
        error: "ID submission sudah dipakai untuk versi form lain",
        code: "IDEMPOTENCY_CONFLICT",
        retryable: false,
      });
      await expect(Promise.resolve(prisma.submission.count({ where: { clientSubmissionId } }))).resolves.toBe(1);
    }
  });

  it("idempotency key per user: ID yang sama milik user lain adalah submission terpisah", async () => {
    const clientSubmissionId = randomUUID();
    asUser(enumeratorId);
    const mine = await sync(envelope("a1", "form-a", { nama: "Andi" }, { clientSubmissionId }));
    // user lain tidak punya assignment: ditolak, bukan dianggap replay milik user pertama
    asUser(otherEnumeratorId);
    await expect(Promise.resolve(sync(envelope("a1", "form-a", { nama: "Andi" }, { clientSubmissionId })))).resolves.toMatchObject({
      status: 403,
      body: { code: "ASSIGNMENT_REQUIRED" },
    });
    expect(mine.status).toBe(201);
  });

  it("menolak mode nonaktif dan enumerator tanpa assignment", async () => {
    asUser(enumeratorId);
    await expect(Promise.resolve(sync(envelope("b1", "form-b", { nama: "Budi" }, { clientSubmissionId: randomUUID() })))).resolves.toEqual({
      status: 403,
      body: { error: "Form ini tidak menerima submission enumerator", code: "MODE_DISABLED", retryable: true },
    });
    await expect(Promise.resolve(sync(envelope("e1", "form-e", { nama: "Budi" }, { clientSubmissionId: randomUUID() })))).resolves.toEqual({
      status: 403,
      body: { error: "Anda tidak ditugaskan untuk form ini", code: "ASSIGNMENT_REQUIRED", retryable: true },
    });
  });

  it("lokasi wajib, lalu titik di luar wilayah assignment ditolak", async () => {
    asUser(enumeratorId);
    await expect(Promise.resolve(sync(envelope("c1", "form-c", { nama: "Budi" }, { clientSubmissionId: randomUUID() })))).resolves.toEqual({
      status: 400,
      body: { error: "Lokasi wajib diisi untuk form ini", code: "LOCATION_REQUIRED", retryable: false },
    });
    await expect(Promise.resolve(
      sync(envelope("c1", "form-c", { nama: "Budi" }, { clientSubmissionId: randomUUID(), ...FAR_POINT })),
    )).resolves.toEqual({
      status: 403,
      body: { error: "Titik di luar wilayah yang ditugaskan ke Anda", code: "OUTSIDE_ASSIGNMENT", retryable: true },
    });
  });

  it("jawaban wilayah butuh versi master dan kode yang ada pada versi itu", async () => {
    asUser(enumeratorId);
    const answers = { wilayah: "6501010001001" };
    await expect(Promise.resolve(sync(envelope("d1", "form-d", answers, { clientSubmissionId: randomUUID() })))).resolves.toEqual({
      status: 400,
      body: {
        error: "Jawaban wilayah tidak valid",
        code: "INVALID_AREA_ANSWER",
        retryable: false,
        details: [{ path: "areaVersionCode", message: "Versi master wilayah wajib dikirim" }],
      },
    });
    await expect(Promise.resolve(
      sync(envelope("d1", "form-d", answers, { clientSubmissionId: randomUUID(), areaVersionCode: "1999.1" })),
    )).resolves.toMatchObject({
      status: 400,
      body: { code: "INVALID_AREA_ANSWER", details: [{ path: "wilayah" }] },
    });
  });
});
