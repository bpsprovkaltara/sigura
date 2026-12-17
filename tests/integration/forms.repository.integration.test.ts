import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { PrismaClient } from "@prisma/client";
import { PrismaFormRepository } from "@/infrastructure/database/repositories/forms/prisma-form-repository";
import { integrationDatabaseUrl } from "../support/integration-database";

const slug = "it-form-repository";
let prisma: PrismaClient;
let repository: PrismaFormRepository;
let adminId: string;
let enumeratorId: string;
let projectId: string;
let formId: string;

// Kunci slug/email tetap: aman bila beforeAll gagal (id undefined = tanpa filter di Prisma)
// dan membersihkan sisa run yang crash.
async function cleanup() {
  await prisma.assignment.deleteMany({ where: { form: { project: { slug } } } });
  await prisma.formVersion.deleteMany({ where: { form: { project: { slug } } } });
  await prisma.form.deleteMany({ where: { project: { slug } } });
  await prisma.projectMember.deleteMany({ where: { project: { slug } } });
  await prisma.project.deleteMany({ where: { slug } });
  await prisma.user.deleteMany({ where: { email: { startsWith: `${slug}` } } });
}

beforeAll(async () => {
  prisma = new PrismaClient({ datasources: { db: { url: integrationDatabaseUrl() } } });
  await cleanup();
  repository = new PrismaFormRepository(prisma);
  adminId = (await prisma.user.create({ data: { email: `${slug}-admin@example.test`, name: "Admin", role: "ADMIN", password: "x" } })).id;
  enumeratorId = (
    await prisma.user.create({ data: { email: `${slug}-enum@example.test`, name: "Enum", role: "ENUMERATOR", password: "x" } })
  ).id;
  projectId = (
    await prisma.project.create({
      data: { name: "IT", slug, status: "ACTIVE", createdById: adminId, members: { create: { userId: adminId, role: "MANAGER" } } },
    })
  ).id;
});

afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
});

describe("PrismaFormRepository", () => {
  it("form: create, slug unik per kegiatan, ref, dan member role", async () => {
    const form = await repository.createForm({
      projectId,
      name: "Form IT",
      slug: "form-it",
      geoConfig: { location: "required" },
      modes: { enumerator: true, selfSubmission: true },
    });
    formId = form.id;
    expect(form).toMatchObject({ isActive: true, modes: { enumerator: true } });
    await expect(Promise.resolve(repository.formSlugExists(projectId, "form-it"))).resolves.toBe(true);
    await expect(Promise.resolve(repository.findFormRef(formId))).resolves.toEqual({ projectId, projectSlug: slug, formSlug: "form-it" });
    await expect(Promise.resolve(repository.memberRole(adminId, projectId))).resolves.toBe("MANAGER");
    await expect(Promise.resolve(repository.memberRole(enumeratorId, projectId))).resolves.toBeNull();
  });

  it("FormVersion: nomor naik, published hanya memuat versi terbaru, nomor ganda ditolak DB", async () => {
    await expect(Promise.resolve(repository.latestVersionNumber(formId))).resolves.toBeNull();
    const base = { formId, schema: { type: "object" }, uiSchema: {}, builderConfig: [], publishedById: adminId };
    await repository.createVersion({ ...base, version: 1 });
    await repository.createVersion({ ...base, version: 2 });
    await expect(Promise.resolve(repository.latestVersionNumber(formId))).resolves.toBe(2);

    const published = await repository.findPublished(slug, "form-it");
    expect(published?.versions.map((v) => v.version)).toEqual([2]);
    expect(published?.project).toMatchObject({ slug, status: "ACTIVE" });

    const conflict = { code: "CONFLICT", message: "Versi baru saja dipublish, muat ulang" };
    await expect(Promise.resolve(repository.createVersion({ ...base, version: 2 }))).rejects.toMatchObject(conflict);

    // Dua publish bersamaan membaca nomor terakhir yang sama: satu tersimpan, satu CONFLICT yang bisa ditampilkan.
    const results = await Promise.allSettled([repository.createVersion({ ...base, version: 3 }), repository.createVersion({ ...base, version: 3 })]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(results.find((r) => r.status === "rejected")).toMatchObject({ reason: conflict });
  });

  it("slug form ganda yang lolos pre-check → CONFLICT, bukan error Prisma", async () => {
    const input = { projectId, name: "Ganda", slug: "form-it", geoConfig: {}, modes: {} };
    await expect(Promise.resolve(repository.createForm(input))).rejects.toMatchObject({ code: "CONFLICT", message: "Slug sudah dipakai di kegiatan ini" });
  });

  it("assignment: create, duplikat terdeteksi, terbaca untuk halaman admin dan lapangan, lalu dihapus", async () => {
    const input = { formId, userId: enumeratorId, areaCode: "6501" };
    await expect(Promise.resolve(repository.userRole(enumeratorId))).resolves.toBe("ENUMERATOR");
    const assignment = await repository.createAssignment(input);
    await expect(Promise.resolve(repository.assignmentExists(input))).resolves.toBe(true);

    const admin = await repository.findWithAssignments(slug, "form-it");
    expect(admin?.assignments).toMatchObject([{ areaCode: "6501", user: { id: enumeratorId, name: "Enum" } }]);
    await expect(Promise.resolve(repository.listActiveEnumerators())).resolves.toContainEqual(
      expect.objectContaining({ id: enumeratorId, email: `${slug}-enum@example.test` }),
    );
    const mine = await repository.listUserAssignments(enumeratorId);
    expect(mine).toMatchObject([{ areaCode: "6501", form: { slug: "form-it", project: { slug, status: "ACTIVE" } } }]);

    await expect(Promise.resolve(repository.findAssignmentRef(assignment.id))).resolves.toEqual({ projectId, projectSlug: slug });
    await repository.deleteAssignment(assignment.id);
    await expect(Promise.resolve(repository.assignmentExists(input))).resolves.toBe(false);
  });
});
