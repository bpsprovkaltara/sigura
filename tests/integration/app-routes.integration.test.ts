import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { NextRequest } from "next/server";
import { useWebIntegrationDatabase } from "./web-database";

// Characterization test: mengunci perilaku ekspor, search, register, dan halaman lapangan
// yang ADA SEKARANG sebelum keempatnya dipindah ke core (T7). Handler asli, session di-mock.

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));
vi.mock("@/app/(field)/lapangan/[projectSlug]/[formSlug]/EnumeratorFormPage", () => ({ EnumeratorFormPage: () => null }));

const slug = "it-approutes";
// Token unik: search bersifat global dan DB integrasi dipakai bersama.
const token = "zqxappr";
let prisma: PrismaClient;
let exportGet: (req: NextRequest, ctx: { params: Promise<{ slug: string }> }) => Promise<Response>;
let searchGet: (req: NextRequest) => Promise<Response>;
let registerPost: (req: NextRequest) => Promise<Response>;
let LapanganPage: (props: { params: Promise<{ projectSlug: string; formSlug: string }> }) => Promise<{ props: Record<string, unknown> }>;
let adminId: string;
let enumeratorId: string;
const ids: Record<string, string> = {};

const asAdmin = () => getServerSession.mockResolvedValue({ user: { id: adminId, role: "ADMIN" } });
const asEnumerator = () => getServerSession.mockResolvedValue({ user: { id: enumeratorId, role: "ENUMERATOR" } });

async function cleanup() {
  await prisma.submission.deleteMany({ where: { project: { slug: { startsWith: slug } } } });
  await prisma.assignment.deleteMany({ where: { form: { project: { slug: { startsWith: slug } } } } });
  await prisma.formVersion.deleteMany({ where: { form: { project: { slug: { startsWith: slug } } } } });
  await prisma.form.deleteMany({ where: { project: { slug: { startsWith: slug } } } });
  await prisma.project.deleteMany({ where: { slug: { startsWith: slug } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: slug } } });
}

beforeAll(async () => {
  prisma = new PrismaClient({ datasources: { db: { url: useWebIntegrationDatabase() } } });
  await cleanup();
  ({ GET: exportGet } = await import("@/app/api/kegiatan/[slug]/export/route"));
  ({ GET: searchGet } = await import("@/app/api/search/route"));
  ({ POST: registerPost } = await import("@/app/api/users/register/route"));
  ({ default: LapanganPage } = (await import("@/app/(field)/lapangan/[projectSlug]/[formSlug]/page")) as unknown as {
    default: typeof LapanganPage;
  });

  adminId = (await prisma.user.create({ data: { email: `${slug}-admin@example.test`, name: "Admin", role: "ADMIN", password: "x", nip: `${slug}-nip` } })).id;
  enumeratorId = (await prisma.user.create({ data: { email: `${slug}-enum@example.test`, name: "Enum", role: "ENUMERATOR", password: "x" } })).id;

  const project = await prisma.project.create({ data: { name: `Survei ${token} Utama`, slug, status: "ACTIVE", createdById: adminId } });
  const enumerator = { enumerator: true, selfSubmission: false };
  const form = (formSlug: string, modes: object) =>
    prisma.form.create({ data: { projectId: project.id, name: `Form ${token} ${formSlug}`, slug: formSlug, modes, geoConfig: { location: "optional" } } });
  const formA = await form("form-a", enumerator);
  ids.formA = formA.id;
  const formOff = await form("form-off", { enumerator: false, selfSubmission: true });
  const formNoVersion = await form("form-nover", enumerator);
  await form("form-unassigned", enumerator);

  const schema = { type: "object", properties: { nama: { type: "string" } } };
  const version = (formId: string, n: number, extra: object = {}) =>
    prisma.formVersion.create({ data: { formId, version: n, schema, publishedById: adminId, ...extra } });
  await version(formA.id, 1);
  ids.versionA2 = (await version(formA.id, 2, { uiSchema: { nama: { "ui:autofocus": true } } })).id;
  await version(formOff.id, 1);
  for (const formId of [formA.id, formOff.id, formNoVersion.id]) {
    await prisma.assignment.create({ data: { userId: enumeratorId, formId, areaCode: "6501010001001" } });
  }

  const submission = (id: string, data: object, status: "PENDING" | "APPROVED", at: string, point?: [number, number]) =>
    prisma.submission.create({
      data: {
        id,
        formVersionId: ids.versionA2,
        projectId: project.id,
        data,
        status,
        mode: "SELF",
        createdAt: new Date(at),
        ...(point ? { latitude: point[0], longitude: point[1], areaCode: "6501010001001" } : {}),
      },
    });
  await submission(`${slug}-s1`, { nama: "Budi, \"B\"", id: "bentrok" }, "PENDING", "2026-01-02T03:04:05.000Z", [3.3, 117.6]);
  await submission(`${slug}-s2`, { nama: "=SUM(A1)" }, "APPROVED", "2026-01-01T00:00:00.000Z");

  // Enam project tambahan: membuktikan batas take 6 per jenis.
  for (let i = 0; i < 6; i++) {
    await prisma.project.create({ data: { name: `Cadangan ${token} ${i}`, slug: `${slug}-extra-${i}`, status: "ACTIVE", createdById: adminId } });
  }
});

afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
  const { prisma: appPrisma } = await import("@/lib/prisma");
  await appPrisma.$disconnect();
});

beforeEach(() => getServerSession.mockReset());

describe("GET /api/kegiatan/[slug]/export", () => {
  const get = (path: string, projectSlug = slug) =>
    exportGet(new NextRequest(`http://localhost/api/kegiatan/${projectSlug}/export${path}`), { params: Promise.resolve({ slug: projectSlug }) });

  it("CSV: header unduhan dan isi baris dengan escape, meta menang atas jawaban bentrok", async () => {
    asAdmin();
    const res = await get("");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("content-disposition")).toBe(`attachment; filename="${slug}.csv"`);
    expect(await res.text()).toBe(
      [
        // Urutan kolom jawaban mengikuti urutan key JSONB (pendek dulu), bukan urutan kirim.
        "id,form,version,status,createdAt,latitude,longitude,areaCode,id_jawaban,nama",
        `${slug}-s1,Form ${token} form-a,2,PENDING,2026-01-02T03:04:05.000Z,3.3,117.6,6501010001001,bentrok,"Budi, ""B"""`,
        `${slug}-s2,Form ${token} form-a,2,APPROVED,2026-01-01T00:00:00.000Z,,,,,'=SUM(A1)`,
      ].join("\n"),
    );
  });

  it("filter status dan GeoJSON hanya baris berkoordinat", async () => {
    asAdmin();
    const csv = await (await get("?status=APPROVED")).text();
    expect(csv.split("\n")).toHaveLength(2);
    const res = await get("?format=geojson");
    expect(res.headers.get("content-disposition")).toBe(`attachment; filename="${slug}.geojson"`);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(await res.json()).toEqual({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          geometry: { type: "Point", coordinates: [117.6, 3.3] },
          properties: {
            id: `${slug}-s1`,
            form: `Form ${token} form-a`,
            version: 2,
            status: "PENDING",
            createdAt: "2026-01-02T03:04:05.000Z",
            areaCode: "6501010001001",
            nama: 'Budi, "B"',
            id_jawaban: "bentrok",
          },
        },
      ],
    });
  });

  it("status sentinel/asing (#18) diperlakukan sebagai semua status, bukan 500", async () => {
    asAdmin();
    for (const status of ["__all__", "BOGUS"]) {
      const res = await get(`?status=${status}`);
      expect(res.status).toBe(200);
      expect((await res.text()).split("\n")).toHaveLength(3);
    }
  });

  it("non-admin 403, kegiatan tidak ada 404", async () => {
    asEnumerator();
    const forbidden = await get("");
    expect([forbidden.status, await forbidden.json()]).toEqual([403, { error: "Tidak diizinkan" }]);
    asAdmin();
    const missing = await get("", `${slug}-tidak-ada`);
    expect([missing.status, await missing.json()]).toEqual([404, { error: "Kegiatan tidak ditemukan" }]);
  });
});

describe("GET /api/search", () => {
  const search = async (q?: string) => {
    const res = await searchGet(new NextRequest(`http://localhost/api/search${q === undefined ? "" : `?q=${encodeURIComponent(q)}`}`));
    return { status: res.status, body: await res.json() };
  };

  it("admin: kegiatan dan form cocok tanpa peka huruf, maksimal 6 per jenis, href halaman tujuan", async () => {
    asAdmin();
    const { status, body } = await search(`  ${token.toUpperCase()} `);
    expect(status).toBe(200);
    const projects = body.results.filter((r: { type: string }) => r.type === "project");
    const forms = body.results.filter((r: { type: string }) => r.type === "form");
    expect(projects).toHaveLength(6);
    expect(projects.every((r: { sublabel: string; href: string }) => r.sublabel === "Kegiatan" && r.href.startsWith(`/kegiatan/${slug}`))).toBe(true);
    expect(forms).toHaveLength(4);
    expect(forms).toContainEqual({
      type: "form",
      label: `Form ${token} form-a`,
      sublabel: `Survei ${token} Utama`,
      href: `/kegiatan/${slug}/form-a/builder`,
    });
    expect(body.results.indexOf(forms[0])).toBe(projects.length);
  });

  it("q kosong atau < 2 karakter → kosong; non-admin dan tanpa session 403", async () => {
    asAdmin();
    await expect(search()).resolves.toEqual({ status: 200, body: { results: [] } });
    await expect(search(" z ")).resolves.toEqual({ status: 200, body: { results: [] } });
    asEnumerator();
    await expect(search(token)).resolves.toEqual({ status: 403, body: { error: "Tidak diizinkan" } });
    getServerSession.mockResolvedValue(null);
    await expect(search(token)).resolves.toEqual({ status: 403, body: { error: "Tidak diizinkan" } });
  });
});

describe("POST /api/users/register", () => {
  const register = async (body: unknown) => {
    const res = await registerPost(
      new NextRequest("http://localhost/api/users/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    );
    return { status: res.status, body: await res.json() };
  };
  const valid = { name: "Baru", email: `${slug}-baru@example.test`, password: "rahasia-uji" };

  it("hanya ADMIN; selain itu 401 Unauthorized tanpa menyentuh data", async () => {
    getServerSession.mockResolvedValue(null);
    await expect(register(valid)).resolves.toEqual({ status: 401, body: { error: "Unauthorized" } });
    asEnumerator();
    await expect(register(valid)).resolves.toEqual({ status: 401, body: { error: "Unauthorized" } });
    await expect(prisma.user.count({ where: { email: valid.email } })).resolves.toBe(0);
  });

  it("field wajib, email dan NIP ganda → 400 dengan pesan tetap", async () => {
    asAdmin();
    const missing = { status: 400, body: { error: "Nama, email, dan password wajib diisi" } };
    await expect(register({ ...valid, name: "" })).resolves.toEqual(missing);
    await expect(register({ email: valid.email })).resolves.toEqual(missing);
    await expect(register({ ...valid, email: `${slug}-admin@example.test` })).resolves.toEqual({ status: 400, body: { error: "Email sudah terdaftar" } });
    await expect(register({ ...valid, nip: `${slug}-nip` })).resolves.toEqual({ status: 400, body: { error: "NIP sudah terdaftar" } });
  });

  it("role di luar enum, format email, dan password pendek → 400, bukan 500", async () => {
    asAdmin();
    await expect(register({ ...valid, role: "SUPERADMIN" })).resolves.toEqual({ status: 400, body: { error: "Role tidak valid" } });
    await expect(register({ ...valid, email: "bukan-email" })).resolves.toEqual({ status: 400, body: { error: "Format email tidak valid" } });
    await expect(register({ ...valid, password: "12345" })).resolves.toEqual({ status: 400, body: { error: "Password minimal 6 karakter" } });
    await expect(prisma.user.count({ where: { email: valid.email } })).resolves.toBe(0);
  });

  it("nip dan phone kosong disimpan null; dua user tanpa NIP tidak bentrok", async () => {
    asAdmin();
    for (const name of ["tanpa-nip-1", "tanpa-nip-2"]) {
      const res = await register({ ...valid, email: `${slug}-${name}@example.test`, nip: "", phone: "" });
      expect([res.status, res.body.nip, res.body.phone]).toEqual([201, null, null]);
    }
  });

  it("201 tanpa password; default ENUMERATOR; password di-hash bcrypt cost 12", async () => {
    asAdmin();
    const res = await register({ ...valid, phone: "0812" });
    expect(res).toEqual({
      status: 201,
      body: {
        id: expect.any(String),
        name: "Baru",
        email: valid.email,
        role: "ENUMERATOR",
        phone: "0812",
        nip: null,
        isActive: true,
        createdAt: expect.any(String),
      },
    });
    const stored = await prisma.user.findUniqueOrThrow({ where: { email: valid.email } });
    expect(stored.password).toMatch(/^\$2[aby]\$12\$/);
    expect(stored.password).not.toContain(valid.password);
  });

  it("body bukan JSON → 500 dengan pesan aman", async () => {
    asAdmin();
    const res = await registerPost(new NextRequest("http://localhost/api/users/register", { method: "POST", body: "{" }));
    expect([res.status, await res.json()]).toEqual([500, { error: "Terjadi kesalahan server" }]);
  });
});

describe("halaman lapangan /lapangan/[projectSlug]/[formSlug]", () => {
  const render = (formSlug: string, projectSlug = slug) => LapanganPage({ params: Promise.resolve({ projectSlug, formSlug }) });

  it("memuat FormVersion terbaru form yang di-assign beserta identitas owner outbox", async () => {
    asEnumerator();
    const element = await render("form-a");
    expect(element.props).toEqual({
      projectSlug: slug,
      formSlug: "form-a",
      formVersionId: ids.versionA2,
      ownerUserId: enumeratorId,
      formName: `Form ${token} form-a`,
      projectName: `Survei ${token} Utama`,
      schema: { type: "object", properties: { nama: { type: "string" } } },
      uiSchema: { nama: { "ui:autofocus": true } },
      locationMode: "optional",
    });
  });

  it("urutan penolakan: login, form tidak ada, mode mati, belum di-assign, belum ada versi", async () => {
    getServerSession.mockResolvedValue(null);
    await expect(render("form-a")).rejects.toThrow("REDIRECT:/login");
    asEnumerator();
    await expect(render("tidak-ada")).rejects.toThrow("NOT_FOUND");
    await expect(render("form-off")).rejects.toThrow("NOT_FOUND");
    await expect(render("form-unassigned")).rejects.toThrow("REDIRECT:/lapangan");
    await expect(render("form-nover")).rejects.toThrow("NOT_FOUND");
    getServerSession.mockResolvedValue({ user: { id: adminId, role: "ADMIN" } });
    await expect(render("form-nover")).rejects.toThrow("REDIRECT:/lapangan");
  });
});
