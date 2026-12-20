import { afterAll, beforeAll, describe, expect, it, vi } from "bun:test";
import { hoisted } from "../support/bun-compat";
import { PrismaClient } from "@prisma/client";
import { verifyPassword } from "@/lib/password";
import { NextRequest } from "next/server";
import { useWebIntegrationDatabase } from "./web-database";

// Characterization test: mengunci perilaku CRUD admin /api/users dan /api/users/[id]
// sebelum keduanya dipindah ke core (T9). Handler asli, session di-mock.

const { getServerSession } = hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));

const slug = "it-usersadm";
let prisma: PrismaClient;
type Ctx = { params: Promise<{ id: string }> };
let listGet: () => Promise<Response>;
let createPost: (req: NextRequest) => Promise<Response>;
let detailGet: (req: NextRequest, ctx: Ctx) => Promise<Response>;
let detailPatch: (req: NextRequest, ctx: Ctx) => Promise<Response>;
let detailDelete: () => Promise<Response>;
let adminId: string;
let supervisorId: string;
let targetId: string;

const as = (id: string | null, role?: string) => getServerSession.mockResolvedValue(id ? { user: { id, role } } : null);
const asAdmin = () => as(adminId, "ADMIN");
const ctx = (id: string): Ctx => ({ params: Promise.resolve({ id }) });
const jsonReq = (method: string, body: unknown) =>
  new NextRequest("http://localhost/api/users", {
    method,
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const read = async (res: Response) => ({ status: res.status, body: await res.json() });
const forbidden = { status: 403, body: { error: "Forbidden" } };
const unauthorized = { status: 401, body: { error: "Unauthorized" } };
const serverError = { status: 500, body: { error: "Terjadi kesalahan server" } };

async function cleanup() {
  await prisma.user.deleteMany({ where: { email: { startsWith: slug } } });
}

beforeAll(async () => {
  prisma = new PrismaClient({ datasources: { db: { url: useWebIntegrationDatabase() } } });
  await cleanup();
  ({ GET: listGet, POST: createPost } = (await import("@/app/api/users/route")) as unknown as {
    GET: typeof listGet;
    POST: typeof createPost;
  });
  ({ GET: detailGet, PATCH: detailPatch, DELETE: detailDelete } = (await import("@/app/api/users/[id]/route")) as unknown as {
    GET: typeof detailGet;
    PATCH: typeof detailPatch;
    DELETE: typeof detailDelete;
  });
  const user = (name: string, role: "ADMIN" | "SUPERVISOR" | "ENUMERATOR", extra: object = {}) =>
    prisma.user.create({ data: { email: `${slug}-${name}@example.test`, name, role, password: "x", ...extra } });
  // createdAt eksplisit: urutan "terbaru dulu" tidak boleh bergantung pada milidetik pembuatan.
  const at = (second: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, second));
  adminId = (await user("admin", "ADMIN", { nip: `${slug}-nip-admin`, createdAt: at(1) })).id;
  supervisorId = (await user("sup", "SUPERVISOR", { createdAt: at(2) })).id;
  targetId = (await user("target", "ENUMERATOR", { nip: `${slug}-nip-target`, phone: "0811", createdAt: at(3) })).id;
});

afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
});

describe("GET /api/users", () => {
  it("tanpa session 401, ENUMERATOR 403", async () => {
    as(null);
    await expect(Promise.resolve(read(await listGet()))).resolves.toEqual(unauthorized);
    as(targetId, "ENUMERATOR");
    await expect(Promise.resolve(read(await listGet()))).resolves.toEqual(forbidden);
  });

  it("ADMIN dan SUPERVISOR mendapat daftar tanpa password, terbaru dulu", async () => {
    for (const actor of [() => asAdmin(), () => as(supervisorId, "SUPERVISOR")]) {
      actor();
      const { status, body } = await read(await listGet());
      expect(status).toBe(200);
      const mine = (body as { email: string }[]).filter((u) => u.email.startsWith(slug));
      expect(mine.map((u) => u.email)).toEqual([`${slug}-target@example.test`, `${slug}-sup@example.test`, `${slug}-admin@example.test`]);
      expect(Object.keys(mine[0]).sort()).toEqual(["createdAt", "email", "id", "isActive", "name", "nip", "phone", "role"]);
    }
  });
});

describe("POST /api/users", () => {
  const valid = { name: "Baru", email: `${slug}-baru@example.test`, password: "rahasia" };
  const create = async (body: unknown) => read(await createPost(jsonReq("POST", body)));

  it("tanpa session 401, SUPERVISOR 403 sebelum validasi", async () => {
    as(null);
    await expect(Promise.resolve(create(valid))).resolves.toEqual(unauthorized);
    as(supervisorId, "SUPERVISOR");
    await expect(Promise.resolve(create({}))).resolves.toEqual(forbidden);
  });

  it("validasi dan konflik dengan pesan bahasa Inggris, berurutan", async () => {
    asAdmin();
    const required = { status: 400, body: { error: "Name, email, and password are required" } };
    await expect(Promise.resolve(create({ ...valid, name: "" }))).resolves.toEqual(required);
    await expect(Promise.resolve(create({ email: valid.email }))).resolves.toEqual(required);
    await expect(Promise.resolve(create({ ...valid, email: "bukan-email" }))).resolves.toEqual({ status: 400, body: { error: "Invalid email format" } });
    await expect(Promise.resolve(create({ ...valid, password: "12345" }))).resolves.toEqual({ status: 400, body: { error: "Password must be at least 6 characters" } });
    await expect(Promise.resolve(create({ ...valid, email: `${slug}-admin@example.test` }))).resolves.toEqual({ status: 400, body: { error: "Email already exists" } });
    await expect(Promise.resolve(create({ ...valid, nip: `${slug}-nip-admin` }))).resolves.toEqual({ status: 400, body: { error: "NIP already exists" } });
  });

  it("role di luar enum → 400 'Invalid role' tanpa membuat user", async () => {
    asAdmin();
    for (const role of ["SUPERADMIN", 123]) {
      await expect(Promise.resolve(create({ ...valid, role }))).resolves.toEqual({ status: 400, body: { error: "Invalid role" } });
    }
    await expect(Promise.resolve(prisma.user.count({ where: { email: valid.email } }))).resolves.toBe(0);
  });

  it("201: default ENUMERATOR aktif, password di-hash bcrypt, isActive bisa diset", async () => {
    asAdmin();
    const { status, body } = await create({ ...valid, phone: "" });
    expect(status).toBe(201);
    expect(body).toMatchObject({ name: "Baru", email: valid.email, role: "ENUMERATOR", phone: null, nip: null, isActive: true });
    expect(Object.keys(body).sort()).toEqual(["createdAt", "email", "id", "isActive", "name", "nip", "phone", "role"]);
    const stored = await prisma.user.findUniqueOrThrow({ where: { email: valid.email } });
    expect(stored.password).toMatch(/^\$2[aby]\$\d{2}\$/);
    await expect(Promise.resolve(verifyPassword("rahasia", stored.password))).resolves.toBe(true);

    const inactive = await create({ ...valid, email: `${slug}-nonaktif@example.test`, role: "SUPERVISOR", isActive: false });
    expect(inactive.body).toMatchObject({ role: "SUPERVISOR", isActive: false });
  });

  it("JSON rusak → 500", async () => {
    asAdmin();
    await expect(Promise.resolve(create("{"))).resolves.toEqual(serverError);
  });
});

describe("GET /api/users/[id]", () => {
  const detail = async (id: string) => read(await detailGet(jsonReq("GET", undefined), ctx(id)));

  it("tanpa session 401, SUPERVISOR 403, tidak ada 404", async () => {
    as(null);
    await expect(Promise.resolve(detail(targetId))).resolves.toEqual(unauthorized);
    as(supervisorId, "SUPERVISOR");
    await expect(Promise.resolve(detail(targetId))).resolves.toEqual(forbidden);
    asAdmin();
    await expect(Promise.resolve(detail("tidak-ada"))).resolves.toEqual({ status: 404, body: { error: "User not found" } });
  });

  it("ADMIN mendapat detail termasuk updatedAt, tanpa password", async () => {
    asAdmin();
    const { status, body } = await detail(targetId);
    expect(status).toBe(200);
    expect(body).toMatchObject({ id: targetId, nip: `${slug}-nip-target`, phone: "0811" });
    expect(Object.keys(body).sort()).toEqual(["createdAt", "email", "id", "isActive", "name", "nip", "phone", "role", "updatedAt"]);
  });
});

describe("PATCH /api/users/[id]", () => {
  const patch = async (id: string, body: unknown) => read(await detailPatch(jsonReq("PATCH", body), ctx(id)));

  it("tanpa session 401, SUPERVISOR 403, tidak ada 404 sebelum cek konflik", async () => {
    as(null);
    await expect(Promise.resolve(patch(targetId, {}))).resolves.toEqual(unauthorized);
    as(supervisorId, "SUPERVISOR");
    await expect(Promise.resolve(patch(targetId, { name: "x" }))).resolves.toEqual(forbidden);
    asAdmin();
    await expect(Promise.resolve(patch("tidak-ada", { email: `${slug}-admin@example.test` }))).resolves.toEqual({ status: 404, body: { error: "User not found" } });
  });

  it("email/NIP milik user lain → 400; milik sendiri boleh", async () => {
    asAdmin();
    await expect(Promise.resolve(patch(targetId, { email: `${slug}-admin@example.test` }))).resolves.toEqual({ status: 400, body: { error: "Email already exists" } });
    await expect(Promise.resolve(patch(targetId, { nip: `${slug}-nip-admin` }))).resolves.toEqual({ status: 400, body: { error: "NIP already exists" } });
    const same = await patch(targetId, { email: `${slug}-target@example.test`, nip: `${slug}-nip-target` });
    expect(same.status).toBe(200);
  });

  it("hanya field yang dikirim berubah; string kosong mengosongkan phone/nip; tanpa updatedAt", async () => {
    asAdmin();
    const renamed = await patch(targetId, { name: "Target Baru", isActive: false });
    expect(renamed.body).toMatchObject({ name: "Target Baru", isActive: false, phone: "0811", nip: `${slug}-nip-target`, role: "ENUMERATOR" });
    expect(Object.keys(renamed.body).sort()).toEqual(["createdAt", "email", "id", "isActive", "name", "nip", "phone", "role"]);
    const cleared = await patch(targetId, { phone: "", nip: "", role: "SUPERVISOR", name: "" });
    expect(cleared.body).toMatchObject({ name: "Target Baru", phone: null, nip: null, role: "SUPERVISOR" });
  });

  it("role di luar enum → 400 'Invalid role' tanpa mengubah user", async () => {
    asAdmin();
    const before = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    await expect(Promise.resolve(patch(targetId, { role: "SUPERADMIN", name: "Tidak Jadi" }))).resolves.toEqual({ status: 400, body: { error: "Invalid role" } });
    await expect(Promise.resolve(prisma.user.findUniqueOrThrow({ where: { id: targetId } }))).resolves.toMatchObject({ role: before.role, name: before.name });
  });

  it("JSON rusak → 500", async () => {
    asAdmin();
    await expect(Promise.resolve(patch(targetId, "{"))).resolves.toEqual(serverError);
  });
});

describe("DELETE /api/users/[id]", () => {
  it("selalu 405 dengan header Allow", async () => {
    const res = await detailDelete();
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("GET, PATCH");
  });
});
