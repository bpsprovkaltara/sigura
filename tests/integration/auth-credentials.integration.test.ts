import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "bun:test";
import { spyOnProxy } from "../support/bun-compat";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "@/lib/password";
import { useWebIntegrationDatabase } from "./web-database";

// Characterization test: mengunci login kredensial NextAuth (`authorize`) sebelum
// pencarian user dipindah ke core (#27). Pesan, urutan cek, payload, dan log tetap.

const slug = "it-authcred";
const password = "Rahasia-Login-1";
let prisma: PrismaClient;
let appPrisma: { user: { findUnique: (...args: unknown[]) => unknown } };
let authorize: (credentials: Record<string, string> | undefined) => Promise<unknown>;
let activeId: string;
let inactiveId: string;

const email = (name: string) => `${slug}-${name}@example.test`;
const logs = () => {
  const spies = { log: vi.spyOn(console, "log"), warn: vi.spyOn(console, "warn"), error: vi.spyOn(console, "error") };
  for (const spy of Object.values(spies)) spy.mockImplementation(() => {});
  const lines = (spy: (typeof spies)["log"]) => spy.mock.calls.map(([line]) => String(line).replace(/^\[AUTH [^\]]+\] /, ""));
  return { info: () => lines(spies.log), warn: () => lines(spies.warn), error: () => lines(spies.error) };
};

async function cleanup() {
  await prisma.user.deleteMany({ where: { email: { startsWith: slug } } });
}

beforeAll(async () => {
  prisma = new PrismaClient({ datasources: { db: { url: useWebIntegrationDatabase() } } });
  await cleanup();
  const { authOptions } = await import("@/lib/auth");
  const provider = authOptions.providers[0] as unknown as { options: { authorize: typeof authorize } };
  authorize = (credentials) => provider.options.authorize(credentials);
  ({ prisma: appPrisma } = (await import("@/lib/prisma")) as unknown as { prisma: typeof appPrisma });

  const passwordHash = await hashPassword(password, 4);
  const user = (name: string, isActive: boolean) =>
    prisma.user.create({ data: { email: email(name), name, role: "SUPERVISOR", password: passwordHash, isActive } });
  activeId = (await user("aktif", true)).id;
  inactiveId = (await user("nonaktif", false)).id;
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
});

describe("authorize kredensial", () => {
  it("kredensial kosong ditolak tanpa menyentuh DB", async () => {
    const log = logs();
    for (const credentials of [undefined, { email: "", password }, { email: email("aktif"), password: "" }]) {
      await expect(Promise.resolve(authorize(credentials))).rejects.toThrow(/^Email dan password harus diisi$/);
    }
    expect(log.warn()).toEqual(Array(3).fill("Login failed: missing credentials"));
  });

  // #29: email tidak terdaftar dan password salah berpesan sama (anti-enumerasi); log tetap membedakan.
  it("email tidak terdaftar → 'Email atau password salah'", async () => {
    const log = logs();
    await expect(Promise.resolve(authorize({ email: email("hilang"), password }))).rejects.toThrow(/^Email atau password salah$/);
    expect(log.warn()).toEqual([`Login failed: user not found in database {"email":"${email("hilang")}"}`]);
  });

  it("akun nonaktif ditolak sebelum password dicek", async () => {
    const log = logs();
    await expect(Promise.resolve(authorize({ email: email("nonaktif"), password: "salah" }))).rejects.toThrow(
      /^Akun Anda tidak aktif\. Hubungi administrator\.$/,
    );
    expect(log.warn()).toEqual([`Login failed: account inactive {"email":"${email("nonaktif")}","userId":"${inactiveId}"}`]);
  });

  it("password salah → 'Email atau password salah'", async () => {
    const log = logs();
    await expect(Promise.resolve(authorize({ email: email("aktif"), password: "salah" }))).rejects.toThrow(/^Email atau password salah$/);
    expect(log.warn()).toEqual([`Login failed: invalid password {"email":"${email("aktif")}","userId":"${activeId}"}`]);
  });

  it("sukses → payload session {id, email, name, role} saja", async () => {
    const log = logs();
    await expect(Promise.resolve(authorize({ email: email("aktif"), password }))).resolves.toStrictEqual({
      id: activeId,
      email: email("aktif"),
      name: "aktif",
      role: "SUPERVISOR",
    });
    expect(log.info()).toEqual([
      `Login attempt {"email":"${email("aktif")}"}`,
      `Login success {"email":"${email("aktif")}","role":"SUPERVISOR","userId":"${activeId}"}`,
    ]);
  });

  it("error DB tak terduga → pesan koneksi generik, detail hanya di log", async () => {
    const log = logs();
    // vi.spyOn Bun tidak terpasang pada delegate model Prisma (proxy); lihat spyOnProxy.
    const findUnique = spyOnProxy(appPrisma.user, "findUnique").mockRejectedValueOnce(new Error("connection refused"));
    try {
      await expect(Promise.resolve(authorize({ email: email("aktif"), password }))).rejects.toThrow(
        /^Gagal terhubung ke database\. Periksa koneksi server\.$/,
      );
      expect(log.error()).toEqual([`Login failed: unexpected error {"email":"${email("aktif")}","error":"connection refused"}`]);
    } finally {
      findUnique.mockRestore();
    }
  });
});
