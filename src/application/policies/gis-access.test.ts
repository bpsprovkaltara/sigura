import { beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted } from "../../../tests/support/bun-compat";

const { requireInternalUser } = hoisted(() => ({ requireInternalUser: vi.fn() }));

vi.mock("@/infrastructure/auth/require-internal-user", () => ({ requireInternalUser }));

import { requireGisAdmin, requireGisRead } from "./gis-access";

describe("GIS access policy", () => {
  beforeEach(() => vi.resetAllMocks());

  test("read meneruskan actor yang sudah diautentikasi composition", async () => {
    const actor = { id: "user-1", role: "ENUMERATOR" } as const;
    requireInternalUser.mockResolvedValue({ id: "other-user", role: "ADMIN" });

    expect(requireGisRead(actor)).toEqual(actor);
    expect(requireInternalUser).not.toHaveBeenCalled();
  });

  test("admin menolak actor non-admin yang sudah diautentikasi composition", async () => {
    requireInternalUser.mockResolvedValue({ id: "other-user", role: "ADMIN" });

    expect(() => requireGisAdmin({ id: "user-1", role: "SUPERVISOR" })).toThrow(
      expect.objectContaining({ code: "FORBIDDEN" }),
    );
    expect(requireInternalUser).not.toHaveBeenCalled();
  });

  test("admin menerima actor ADMIN yang sudah diautentikasi composition", async () => {
    const actor = { id: "user-1", role: "ADMIN" } as const;

    expect(requireGisAdmin(actor)).toEqual(actor);
  });
});
