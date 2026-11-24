import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));

// Batas NextAuth: hanya session yang di-mock; guard, requireInternalUser, dan AppError asli.
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));

import { requireGisSession } from "./auth";

const admin = { user: { id: "user-1", role: "ADMIN" } };

describe("requireGisSession", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("NEXTAUTH_SECRET", "test-secret");
    vi.stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
  });

  afterEach(() => vi.unstubAllEnvs());

  test("session internal valid → Actor dari session", async () => {
    await expect(requireGisSession()).resolves.toEqual({ id: "user-1", role: "ADMIN" });
  });

  test("tanpa session → UNAUTHORIZED dan session tetap dicek setelah secret", async () => {
    getServerSession.mockResolvedValue(null);

    await expect(requireGisSession()).rejects.toMatchObject({ name: "AppError", code: "UNAUTHORIZED" });
  });

  test("role di luar role internal → UNAUTHORIZED", async () => {
    getServerSession.mockResolvedValue({ user: { id: "user-1", role: "GUEST" } });

    await expect(requireGisSession()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  test.each([
    ["undefined", undefined],
    ["kosong", ""],
    ["spasi", "   "],
  ])("NEXTAUTH_SECRET %s → tolak aman (401) sebelum membaca session", async (_label, secret) => {
    vi.stubEnv("NEXTAUTH_SECRET", secret);

    await expect(requireGisSession()).rejects.toMatchObject({
      name: "AppError",
      code: "UNAUTHORIZED",
    });
    expect(getServerSession).not.toHaveBeenCalled();
  });

  test("NEXTAUTH_SECRET kosong tidak jatuh ke AUTH_SECRET — next-auth pun memakai string kosong itu", async () => {
    vi.stubEnv("NEXTAUTH_SECRET", "");
    vi.stubEnv("AUTH_SECRET", "fallback-secret");

    await expect(requireGisSession()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(getServerSession).not.toHaveBeenCalled();
  });

  test("AUTH_SECRET diterima bila NEXTAUTH_SECRET tidak diset, seperti resolusi next-auth", async () => {
    vi.stubEnv("NEXTAUTH_SECRET", undefined);
    vi.stubEnv("AUTH_SECRET", "fallback-secret");

    await expect(requireGisSession()).resolves.toEqual({ id: "user-1", role: "ADMIN" });
  });
});
