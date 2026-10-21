import { describe, expect, test } from "vitest";
import type { Actor } from "@/core/entities/actor";
import type { NewUser } from "@/core/repositories/user-repository";
import { registerUser, type RegisterUserDeps } from "./register-user";

function fakeDeps(taken: { emails?: string[]; nips?: string[] } = {}) {
  const created: NewUser[] = [];
  const deps: RegisterUserDeps = {
    users: {
      emailExists: async (email) => (taken.emails ?? []).includes(email),
      nipExists: async (nip) => (taken.nips ?? []).includes(nip),
      create: async (input) => {
        created.push(input);
        return { id: "u1", name: input.name, email: input.email, role: input.role, phone: null, nip: null, isActive: true, createdAt: new Date(0) };
      },
      list: async () => [],
      findById: async () => null,
      update: async () => {
        throw new Error("tidak dipakai");
      },
      findCredentials: async () => null,
    },
    hashPassword: async (password) => `hashed:${password}`,
  };
  return { deps, created };
}

const admin: Actor = { id: "a", role: "ADMIN" };
const input = { name: "Baru", email: "baru@example.test", password: "rahasia", role: "ENUMERATOR" as const };

describe("registerUser", () => {
  test("selain ADMIN → FORBIDDEN tanpa cek atau tulis apa pun", async () => {
    for (const actor of [null, { id: "s", role: "SUPERVISOR" } as Actor, { id: "e", role: "ENUMERATOR" } as Actor]) {
      const { deps, created } = fakeDeps();
      await expect(registerUser(deps, actor, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(created).toHaveLength(0);
    }
  });

  test("email atau NIP terpakai → CONFLICT dengan field", async () => {
    const email = fakeDeps({ emails: [input.email] });
    await expect(registerUser(email.deps, admin, input)).rejects.toMatchObject({ code: "CONFLICT", message: "Email sudah terdaftar", details: { field: "email" } });
    const nip = fakeDeps({ nips: ["123"] });
    await expect(registerUser(nip.deps, admin, { ...input, nip: "123" })).rejects.toMatchObject({ message: "NIP sudah terdaftar", details: { field: "nip" } });
    expect([...email.created, ...nip.created]).toHaveLength(0);
  });

  test("port hanya menerima hash, tidak pernah password mentah", async () => {
    const { deps, created } = fakeDeps({ nips: [""] });
    await registerUser(deps, admin, { ...input, nip: "" });
    expect(created).toEqual([{ name: "Baru", email: input.email, role: "ENUMERATOR", nip: "", passwordHash: "hashed:rahasia" }]);
    expect(JSON.stringify(created)).not.toContain('"rahasia"');
  });
});
