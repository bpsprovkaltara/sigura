import { beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted } from "../../../tests/support/bun-compat";

const { getServerSession } = hoisted(() => ({ getServerSession: vi.fn() }));

vi.mock("next-auth/next", () => ({ getServerSession }));

import { requireInternalUser } from "./require-internal-user";

const authOptions = { providers: [] };

describe("requireInternalUser", () => {
  beforeEach(() => vi.resetAllMocks());

  test("menolak session tanpa identitas internal", async () => {
    getServerSession.mockResolvedValue(null);

    await expect(requireInternalUser(authOptions)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  test("mengembalikan identitas role session yang valid, memakai authOptions yang disuntikkan", async () => {
    getServerSession.mockResolvedValue({ user: { id: "user-1", role: "SUPERVISOR" } });

    await expect(requireInternalUser(authOptions)).resolves.toEqual({ id: "user-1", role: "SUPERVISOR" });
    expect(getServerSession).toHaveBeenCalledWith(authOptions);
  });

  test("menolak role session yang tidak dikenal", async () => {
    getServerSession.mockResolvedValue({ user: { id: "user-1", role: "ROOT" } });

    await expect(requireInternalUser(authOptions)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  test.each([{}, 42, "   "])("menolak id session yang bukan string tak-kosong: %j", async (id) => {
    getServerSession.mockResolvedValue({ user: { id, role: "ADMIN" } });

    await expect(requireInternalUser(authOptions)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
