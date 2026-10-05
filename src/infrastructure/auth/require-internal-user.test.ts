import { beforeEach, describe, expect, test, vi } from "vitest";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));

import { requireInternalUser } from "./require-internal-user";

describe("requireInternalUser", () => {
  beforeEach(() => vi.resetAllMocks());

  test("menolak session tanpa identitas internal", async () => {
    getServerSession.mockResolvedValue(null);

    await expect(requireInternalUser()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  test("mengembalikan identitas role session yang valid", async () => {
    getServerSession.mockResolvedValue({ user: { id: "user-1", role: "SUPERVISOR" } });

    await expect(requireInternalUser()).resolves.toEqual({ id: "user-1", role: "SUPERVISOR" });
  });

  test("menolak role session yang tidak dikenal", async () => {
    getServerSession.mockResolvedValue({ user: { id: "user-1", role: "ROOT" } });

    await expect(requireInternalUser()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  test.each([{}, 42, "   "])("menolak id session yang bukan string tak-kosong: %j", async (id) => {
    getServerSession.mockResolvedValue({ user: { id, role: "ADMIN" } });

    await expect(requireInternalUser()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
