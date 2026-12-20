import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { PrismaClient } from "@prisma/client";
import { PrismaSubmissionGeometryRepository } from "@/infrastructure/database/repositories/spatial/prisma-submission-geometry";
import { PrismaSubmissionRepository } from "@/infrastructure/database/repositories/submissions/prisma-submission-repository";
import { integrationDatabaseUrl } from "../support/integration-database";

const slug = "it-submission-repository";
let prisma: PrismaClient;
let repository: PrismaSubmissionRepository;
let adminId: string;
let projectId: string;
let formId: string;
let pendingId: string;

// Kunci slug/email tetap: aman bila beforeAll gagal (id undefined = tanpa filter di Prisma)
// dan membersihkan sisa run yang crash.
async function cleanup() {
  await prisma.submission.deleteMany({ where: { project: { slug } } });
  await prisma.formVersion.deleteMany({ where: { form: { project: { slug } } } });
  await prisma.form.deleteMany({ where: { project: { slug } } });
  await prisma.projectMember.deleteMany({ where: { project: { slug } } });
  await prisma.project.deleteMany({ where: { slug } });
  await prisma.user.deleteMany({ where: { email: { startsWith: `${slug}` } } });
}

beforeAll(async () => {
  prisma = new PrismaClient({ datasources: { db: { url: integrationDatabaseUrl() } } });
  await cleanup();
  repository = new PrismaSubmissionRepository(prisma, new PrismaSubmissionGeometryRepository(prisma));
  adminId = (await prisma.user.create({ data: { email: `${slug}@example.test`, name: "Admin", role: "ADMIN", password: "x" } })).id;
  const project = await prisma.project.create({
    data: { name: "IT", slug, status: "ACTIVE", createdById: adminId, members: { create: { userId: adminId, role: "REVIEWER" } } },
  });
  projectId = project.id;
  const form = await prisma.form.create({ data: { projectId, name: "Form IT", slug: "form-it", geoConfig: {}, modes: {} } });
  formId = form.id;
  const base = { formId, schema: { type: "object" }, publishedById: adminId };
  const v1 = await prisma.formVersion.create({ data: { ...base, version: 1 } });
  const v2 = await prisma.formVersion.create({ data: { ...base, version: 2 } });
  const submission = (formVersionId: string, data: object, status: "PENDING" | "APPROVED") =>
    prisma.submission.create({ data: { formVersionId, projectId, data, status, mode: "SELF" } });
  pendingId = (await submission(v1.id, { nama: "Budi" }, "PENDING")).id;
  await prisma.attachment.create({ data: { submissionId: pendingId, url: "/uploads/photos/a.jpg" } });
  await submission(v2.id, { nama: "Sari" }, "APPROVED");
  await submission(v2.id, { nama: "Andi" }, "APPROVED");
});

afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
});

describe("PrismaSubmissionRepository", () => {
  it("tabel data: filter status/form/search, paging, dan count membaca versi asal", async () => {
    const all = await repository.listPage(projectId, {}, { limit: 10, offset: 0 });
    expect(all).toHaveLength(3);
    expect(all.find((row) => row.id === pendingId)).toMatchObject({ formVersion: 1, formName: "Form IT", status: "PENDING" });
    await expect(Promise.resolve(repository.count(projectId, { status: "APPROVED" }))).resolves.toBe(2);
    await expect(Promise.resolve(repository.count(projectId, { search: "sari" }))).resolves.toBe(1);
    await expect(Promise.resolve(repository.count(projectId, { formId }))).resolves.toBe(3);
    await expect(Promise.resolve(repository.listPage(projectId, {}, { limit: 2, offset: 2 }))).resolves.toHaveLength(1);
    await expect(Promise.resolve(repository.listForExport(projectId, { status: "APPROVED" }, 1))).resolves.toHaveLength(1);
  });

  it("stats: per status dan per FormVersion dengan nama form", async () => {
    const byStatus = await repository.countByStatus(projectId);
    expect(Object.fromEntries(byStatus.map((row) => [row.status, row.count]))).toEqual({ PENDING: 1, APPROVED: 2 });
    const byVersion = await repository.countByFormVersion(projectId);
    expect(byVersion.map((row) => row.count).sort()).toEqual([1, 2]);
    expect(new Set(byVersion.map((row) => row.formName))).toEqual(new Set(["Form IT"]));
  });

  it("antrean review: foto berurutan menurut orderIndex, bukan urutan insert", async () => {
    const extra = ["c", "b"].map((name, i) => ({ submissionId: pendingId, url: `/uploads/photos/${name}.jpg`, orderIndex: 2 - i }));
    // orderIndex 2 lalu 1 disisipkan setelah a.jpg (0): urutan heap berbeda dari urutan yang diminta.
    for (const data of extra) await prisma.attachment.create({ data });
    try {
      const [pending] = await repository.listPending(projectId);
      expect(pending.attachments.map((a) => a.url)).toEqual(["/uploads/photos/a.jpg", "/uploads/photos/b.jpg", "/uploads/photos/c.jpg"]);
    } finally {
      await prisma.attachment.deleteMany({ where: { submissionId: pendingId, url: { in: extra.map((a) => a.url) } } });
    }
  });

  it("antrean review lalu recordReview: status berubah dan StatusLog tercatat atomik", async () => {
    const pending = await repository.listPending(projectId);
    expect(pending).toMatchObject([
      { id: pendingId, formVersion: { version: 1, form: { name: "Form IT" } }, attachments: [{ url: "/uploads/photos/a.jpg" }] },
    ]);
    // ReviewQueue tidak memakai schema versi; payload RSC tidak membawanya.
    expect(pending[0].formVersion).toStrictEqual({ version: 1, form: { name: "Form IT" } });
    await expect(Promise.resolve(repository.memberRole(adminId, projectId))).resolves.toBe("REVIEWER");
    await expect(Promise.resolve(repository.findReviewRef(pendingId))).resolves.toEqual({ id: pendingId, projectId, projectSlug: slug, status: "PENDING" });

    await repository.recordReview({ submissionId: pendingId, fromStatus: "PENDING", toStatus: "REJECTED", changedById: adminId, note: "buram" });
    await expect(Promise.resolve(repository.findReviewRef(pendingId))).resolves.toMatchObject({ status: "REJECTED" });
    const logs = await prisma.statusLog.findMany({ where: { submissionId: pendingId } });
    expect(logs).toMatchObject([{ fromStatus: "PENDING", toStatus: "REJECTED", changedById: adminId, note: "buram" }]);
    await expect(Promise.resolve(repository.listPending(projectId))).resolves.toEqual([]);
  });

  it("dua review bersamaan: hanya satu yang berlaku, satu StatusLog", async () => {
    const versionId = (await prisma.formVersion.findFirstOrThrow({ where: { formId, version: 1 } })).id;
    for (let round = 0; round < 4; round++) {
      const { id } = await prisma.submission.create({ data: { formVersionId: versionId, projectId, data: {}, status: "PENDING", mode: "SELF" } });
      const review = (toStatus: "APPROVED" | "REJECTED") =>
        repository.recordReview({ submissionId: id, fromStatus: "PENDING", toStatus, changedById: adminId });
      const applied = await Promise.all([review("APPROVED"), review("REJECTED")]);
      expect([...applied].sort()).toEqual([false, true]);
      const logs = await prisma.statusLog.findMany({ where: { submissionId: id } });
      expect(logs).toHaveLength(1);
      await expect(Promise.resolve(repository.findReviewRef(id))).resolves.toMatchObject({ status: logs[0].toStatus });
      await prisma.submission.delete({ where: { id } });
    }
  });

  it("recordReview gagal di tengah → tidak ada perubahan setengah jadi", async () => {
    const [target] = await repository.listPage(projectId, { status: "APPROVED" }, { limit: 1, offset: 0 });
    await expect(Promise.resolve(
      repository.recordReview({ submissionId: target.id, fromStatus: "APPROVED", toStatus: "REVISION", changedById: "user-tidak-ada" }),
    )).rejects.toThrow();
    await expect(Promise.resolve(repository.findReviewRef(target.id))).resolves.toMatchObject({ status: "APPROVED" });
  });
});
