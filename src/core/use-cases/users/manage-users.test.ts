import { describe, expect, test } from "bun:test";
import type { Actor } from "@/core/entities/actor";
import type { UserDetail } from "@/core/entities/user";
import type { UserPatch, UserRepository } from "@/core/repositories/user-repository";
import { getUser, listUsers, updateUser } from "./manage-users";

const admin: Actor = { id: "a", role: "ADMIN" };
const supervisor: Actor = { id: "s", role: "SUPERVISOR" };
const enumerator: Actor = { id: "e", role: "ENUMERATOR" };
const target: UserDetail = {
  id: "u1", name: "Target", email: "t@example.test", role: "ENUMERATOR", phone: null, nip: "111",
  isActive: true, createdAt: new Date(0), updatedAt: new Date(0),
};

function fakeRepository() {
  const updates: [string, UserPatch][] = [];
  const repository: UserRepository = {
    emailExists: async (email) => ["t@example.test", "lain@example.test"].includes(email),
    nipExists: async (nip) => ["111", "222"].includes(nip),
    create: async () => {
      throw new Error("tidak dipakai");
    },
    list: async () => [target],
    findById: async (id) => (id === target.id ? target : null),
    update: async (id, patch) => {
      updates.push([id, patch]);
      return { ...target, ...patch };
    },
    findCredentials: async () => null,
  };
  return { repository, updates };
}

describe("listUsers", () => {
  test("ADMIN dan SUPERVISOR boleh; ENUMERATOR dan tanpa actor FORBIDDEN", async () => {
    const { repository } = fakeRepository();
    for (const actor of [admin, supervisor]) await expect(listUsers(repository, actor)).resolves.toEqual([target]);
    for (const actor of [enumerator, null]) await expect(listUsers(repository, actor)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("getUser", () => {
  test("hanya ADMIN; izin dicek sebelum keberadaan user", async () => {
    const { repository } = fakeRepository();
    await expect(getUser(repository, supervisor, "tidak-ada")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(getUser(repository, admin, "tidak-ada")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(getUser(repository, admin, target.id)).resolves.toBe(target);
  });
});

describe("updateUser", () => {
  test("urutan: izin, keberadaan, email, NIP; tidak ada tulis saat gagal", async () => {
    const { repository, updates } = fakeRepository();
    await expect(updateUser(repository, supervisor, "tidak-ada", { email: "lain@example.test" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(updateUser(repository, admin, "tidak-ada", { email: "lain@example.test" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(updateUser(repository, admin, target.id, { email: "lain@example.test", nip: "222" })).rejects.toMatchObject({
      code: "CONFLICT",
      details: { field: "email" },
    });
    await expect(updateUser(repository, admin, target.id, { nip: "222" })).rejects.toMatchObject({ code: "CONFLICT", details: { field: "nip" } });
    expect(updates).toHaveLength(0);
  });

  test("email/NIP milik sendiri dan nilai kosong tidak dicek konflik", async () => {
    const { repository, updates } = fakeRepository();
    const patch = { email: target.email, nip: "111", phone: null, isActive: false };
    await expect(updateUser(repository, admin, target.id, patch)).resolves.toMatchObject({ isActive: false });
    await updateUser(repository, admin, target.id, { nip: null });
    expect(updates).toEqual([[target.id, patch], [target.id, { nip: null }]]);
  });
});

describe("updateUser: validasi dan normalisasi", () => {
  test("role di luar enum → VALIDATION tanpa lookup atau update", async () => {
    const { repository, updates } = fakeRepository();
    await expect(updateUser(repository, admin, "tidak-ada", { role: "SUPERADMIN" as never })).rejects.toMatchObject({
      code: "VALIDATION",
      details: { field: "role" },
    });
    expect(updates).toEqual([]);
  });

  test("nip/phone kosong menjadi null; field yang tidak dikirim tidak ikut", async () => {
    const { repository, updates } = fakeRepository();
    await updateUser(repository, admin, target.id, { nip: "", phone: "" });
    await updateUser(repository, admin, target.id, { name: "Nama" });
    expect(updates).toEqual([
      [target.id, { nip: null, phone: null }],
      [target.id, { name: "Nama" }],
    ]);
  });
});
