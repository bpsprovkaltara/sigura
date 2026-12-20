import { describe, expect, test } from "bun:test";
import type { UserCredentials } from "@/core/entities/user";
import { authenticateUser, type AuthenticateUserDeps } from "./authenticate-user";

const stored: UserCredentials = { id: "u1", name: "Sup", email: "sup@example.test", role: "SUPERVISOR", isActive: true, passwordHash: "hash:benar" };

function fakeDeps(user: UserCredentials | null = stored) {
  const compared: string[] = [];
  const deps: AuthenticateUserDeps = {
    users: { findCredentials: async (email) => (user?.email === email ? user : null) },
    comparePassword: async (password, passwordHash) => {
      compared.push(password);
      return passwordHash === `hash:${password}`;
    },
  };
  return { deps, compared };
}

describe("authenticateUser", () => {
  test("email tidak terdaftar → not-found tanpa membandingkan password", async () => {
    const { deps, compared } = fakeDeps();
    await expect(authenticateUser(deps, "hilang@example.test", "benar")).resolves.toEqual({ status: "not-found" });
    expect(compared).toEqual([]);
  });

  test("akun nonaktif ditolak sebelum password dibandingkan", async () => {
    const { deps, compared } = fakeDeps({ ...stored, isActive: false });
    await expect(authenticateUser(deps, stored.email, "benar")).resolves.toEqual({ status: "inactive", userId: "u1" });
    expect(compared).toEqual([]);
  });

  test("password salah → wrong-password", async () => {
    const { deps } = fakeDeps();
    await expect(authenticateUser(deps, stored.email, "salah")).resolves.toEqual({ status: "wrong-password", userId: "u1" });
  });

  test("sukses → payload session tanpa hash password", async () => {
    const { deps } = fakeDeps();
    await expect(authenticateUser(deps, stored.email, "benar")).resolves.toStrictEqual({
      status: "ok",
      user: { id: "u1", email: stored.email, name: "Sup", role: "SUPERVISOR" },
    });
  });
});
