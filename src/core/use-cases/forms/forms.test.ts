import { describe, expect, test } from "bun:test";
import type { Actor } from "@/core/entities/actor";
import type { Form, FormVersion, PublishedForm, UserAssignment } from "@/core/entities/form";
import type { FormRepository, NewFormVersion } from "@/core/repositories/form-repository";
import { createAssignment, createForm, deleteAssignment, publishFormVersion } from "./manage-forms";
import { getAssignedForms, getEnumeratorForm } from "./read-forms";

const admin: Actor = { id: "admin", role: "ADMIN" };
const manager: Actor = { id: "manager", role: "SUPERVISOR" };
const outsider: Actor = { id: "outsider", role: "SUPERVISOR" };
const ref = { projectId: "p1", projectSlug: "survei", formSlug: "form-a" };

function fakeRepository(overrides: Partial<FormRepository> = {}) {
  const versions: NewFormVersion[] = [];
  const deleted: string[] = [];
  const repository: FormRepository = {
    memberRole: async (userId) => (userId === "manager" ? "MANAGER" : userId === "outsider" ? "VIEWER" : null),
    findPublished: async () => null,
    findWithAssignments: async () => null,
    findFormRef: async (id) => (id === "f1" ? ref : null),
    formSlugExists: async (_projectId, slug) => slug === "dipakai",
    searchByName: async () => [],
    createForm: async (input) => ({ id: "f-new", ...input }) as unknown as Form,
    projectSlug: async () => "survei",
    latestVersionNumber: async () => 2,
    createVersion: async (input) => {
      versions.push(input);
      return { id: "v", ...input } as unknown as FormVersion;
    },
    listActiveEnumerators: async () => [],
    listUserAssignments: async () => [],
    assignedAreaCodes: async () => [],
    findVersionForSubmission: async () => null,
    userRole: async (id) => ({ "enum-1": "ENUMERATOR", "sup-1": "SUPERVISOR" })[id] ?? null,
    assignmentExists: async (input) => input.areaCode === "ada",
    createAssignment: async (input) => ({ id: "a1", createdAt: new Date(), ...input }),
    findAssignmentRef: async (id) => (id === "a1" ? ref : null),
    deleteAssignment: async (id) => {
      deleted.push(id);
    },
    ...overrides,
  };
  return { repository, versions, deleted };
}

const newForm = { projectId: "p1", name: "Form", slug: "form-baru", geoConfig: {}, modes: {} };
const publishInput = (keys: string[]) => ({ formId: "f1", fieldKeys: keys, schema: {}, uiSchema: {}, builderConfig: [] });

describe("otorisasi pengelolaan form", () => {
  test("tanpa actor, non-member, dan member non-MANAGER ditolak 'Tidak diizinkan'", async () => {
    const { repository } = fakeRepository();
    for (const actor of [null, outsider, { id: "lain", role: "ENUMERATOR" } as Actor]) {
      await expect(createForm(repository, actor, newForm)).rejects.toMatchObject({ code: "FORBIDDEN", message: "Tidak diizinkan" });
    }
  });

  test("ADMIN dan MANAGER kegiatan diizinkan", async () => {
    const { repository } = fakeRepository();
    await expect(createForm(repository, admin, newForm)).resolves.toMatchObject({ projectSlug: "survei" });
    await expect(createForm(repository, manager, newForm)).resolves.toMatchObject({ projectSlug: "survei" });
  });
});

describe("createForm", () => {
  test("slug yang sudah dipakai di kegiatan → CONFLICT", async () => {
    const { repository } = fakeRepository();
    await expect(createForm(repository, admin, { ...newForm, slug: "dipakai" })).rejects.toMatchObject({
      code: "CONFLICT",
      message: "Slug sudah dipakai di kegiatan ini",
    });
  });
});

describe("publishFormVersion", () => {
  test("form tidak ada → NOT_FOUND sebelum cek izin", async () => {
    const { repository } = fakeRepository();
    await expect(publishFormVersion(repository, null, { ...publishInput(["a"]), formId: "x" })).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: "Form tidak ditemukan",
    });
  });

  test("key duplikat ditolak tanpa membuat versi", async () => {
    const { repository, versions } = fakeRepository();
    await expect(publishFormVersion(repository, admin, publishInput(["a", "a"]))).rejects.toMatchObject({
      message: "Key field tidak boleh duplikat",
    });
    expect(versions).toHaveLength(0);
  });

  test("publish membuat versi baru = terakhir + 1 atas nama publisher", async () => {
    const { repository, versions } = fakeRepository();
    await publishFormVersion(repository, manager, publishInput(["a", "b"]));
    expect(versions).toMatchObject([{ formId: "f1", version: 3, publishedById: "manager" }]);
  });

  test("form tanpa versi mulai dari v1", async () => {
    const { repository, versions } = fakeRepository({ latestVersionNumber: async () => null });
    await publishFormVersion(repository, admin, publishInput(["a"]));
    expect(versions[0]?.version).toBe(1);
  });
});

describe("assignment", () => {
  const areas = (active: { id: string; code: string } | null = { id: "wv", code: "2025.1" }, sls = ["6501"]) => ({
    findActiveVersion: async () => active,
    levelsByCode: async (_version: string, codes: string[]) =>
      codes.map((code) => ({ code, level: sls.includes(code) ? ("SLS" as const) : ("DESA" as const) })).filter((row) => row.code !== "hilang"),
  });

  test("urutan pesan: form, izin, user, role, wilayah, duplikat", async () => {
    const { repository } = fakeRepository();
    const input = { formId: "f1", userId: "enum-1", areaCode: "6501" };
    const assign = (actor: Actor | null, overrides: Partial<typeof input>, area = areas(undefined, ["6501", "ada"])) =>
      createAssignment(repository, area, actor, { ...input, ...overrides });
    await expect(assign(null, { formId: "x" })).rejects.toMatchObject({ message: "Form tidak ditemukan" });
    await expect(assign(null, {})).rejects.toMatchObject({ message: "Tidak diizinkan" });
    await expect(assign(admin, { userId: "x" })).rejects.toMatchObject({ message: "User tidak ditemukan" });
    await expect(assign(admin, { userId: "sup-1" })).rejects.toMatchObject({ code: "VALIDATION", message: "Hanya enumerator yang bisa di-assign" });
    await expect(assign(admin, {}, areas(null))).rejects.toMatchObject({ code: "CONFLICT", message: "Belum ada versi Wilkerstat aktif" });
    for (const areaCode of ["hilang", "6501010"]) {
      await expect(assign(admin, { areaCode })).rejects.toMatchObject({ code: "VALIDATION", message: "Kode SLS tidak ditemukan pada versi Wilkerstat aktif" });
    }
    await expect(assign(admin, { areaCode: "ada" })).rejects.toMatchObject({ message: "Assignment ini sudah ada" });
    await expect(assign(admin, {})).resolves.toMatchObject({ projectSlug: "survei", formSlug: "form-a" });
  });

  test("hapus assignment: tidak ada → NOT_FOUND, tanpa izin → FORBIDDEN, MANAGER → terhapus", async () => {
    const { repository, deleted } = fakeRepository();
    await expect(deleteAssignment(repository, admin, "x")).rejects.toMatchObject({ message: "Assignment tidak ditemukan" });
    await expect(deleteAssignment(repository, outsider, "a1")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await deleteAssignment(repository, manager, "a1");
    expect(deleted).toEqual(["a1"]);
  });
});

describe("getAssignedForms", () => {
  const assignment = (formId: string, areaCode: string, form: Partial<UserAssignment["form"]> = {}): UserAssignment =>
    ({
      id: `${formId}-${areaCode}`,
      userId: "u",
      formId,
      areaCode,
      createdAt: new Date(),
      form: { id: formId, isActive: true, modes: { enumerator: true }, project: { name: "P", slug: "p", status: "ACTIVE" }, ...form },
    }) as UserAssignment;

  test("mengelompokkan area per form dan hanya form enumerator aktif di kegiatan ACTIVE", async () => {
    const { repository } = fakeRepository({
      listUserAssignments: async () => [
        assignment("f1", "6501"),
        assignment("f1", "6502"),
        assignment("f2", "6501", { isActive: false }),
        assignment("f3", "6501", { modes: { enumerator: false } }),
        assignment("f4", "6501", { project: { name: "P", slug: "p", status: "CLOSED" } }),
      ],
    });
    const result = await getAssignedForms(repository, "u");
    expect(result.map(({ form, areaCodes }) => [form.id, areaCodes])).toEqual([["f1", ["6501", "6502"]]]);
  });
});

describe("getEnumeratorForm", () => {
  const version = { id: "v2" } as FormVersion;
  const published = (modes: unknown, versions: FormVersion[] = [version]) =>
    ({ id: "f1", modes, versions }) as unknown as PublishedForm;
  const lookup = (form: PublishedForm | null, assigned: string[]) =>
    getEnumeratorForm(
      fakeRepository({ findPublished: async () => form, assignedAreaCodes: async () => assigned }).repository,
      "u1",
      "survei",
      "form-a",
    );

  test("form enumerator yang di-assign → versi terbaru untuk dipin", async () => {
    const form = published({ enumerator: true });
    await expect(lookup(form, ["6501"])).resolves.toEqual({ status: "ok", form, version });
  });

  test("form tidak ada atau mode enumerator mati → not-found", async () => {
    for (const form of [null, published({ selfSubmission: true }), published(null)]) {
      await expect(lookup(form, ["6501"])).resolves.toEqual({ status: "not-found" });
    }
  });

  test("assignment dicek sebelum versi: tanpa assignment → unassigned meski belum ada versi", async () => {
    await expect(lookup(published({ enumerator: true }, []), [])).resolves.toEqual({ status: "unassigned" });
    await expect(lookup(published({ enumerator: true }, []), ["6501"])).resolves.toEqual({ status: "not-found" });
  });
});
