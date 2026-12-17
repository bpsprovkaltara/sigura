import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { PrismaClient } from "@prisma/client";
import type { NewSubmission } from "@/core/entities/submission";
import { PrismaSubmissionGeometryRepository } from "@/infrastructure/database/repositories/spatial/prisma-submission-geometry";
import { PrismaSubmissionRepository } from "@/infrastructure/database/repositories/submissions/prisma-submission-repository";
import { integrationDatabaseUrl } from "../support/integration-database";

const slug = "it-submission-create";
let prisma: PrismaClient;
let repository: PrismaSubmissionRepository;
let base: Omit<NewSubmission, "clientSubmissionId">;

// Kunci slug/email tetap: aman bila beforeAll gagal dan membersihkan sisa run yang crash.
async function cleanup() {
  await prisma.submission.deleteMany({ where: { project: { slug } } });
  await prisma.formVersion.deleteMany({ where: { form: { project: { slug } } } });
  await prisma.form.deleteMany({ where: { project: { slug } } });
  await prisma.project.deleteMany({ where: { slug } });
  await prisma.user.deleteMany({ where: { email: { startsWith: slug } } });
}

beforeAll(async () => {
  prisma = new PrismaClient({ datasources: { db: { url: integrationDatabaseUrl() } } });
  await cleanup();
  repository = new PrismaSubmissionRepository(prisma, new PrismaSubmissionGeometryRepository(prisma));
  const user = await prisma.user.create({ data: { email: `${slug}@example.test`, name: "Enum", role: "ENUMERATOR", password: "x" } });
  const project = await prisma.project.create({ data: { name: "IT", slug, status: "ACTIVE", createdById: user.id } });
  const form = await prisma.form.create({ data: { projectId: project.id, name: "Form", slug: "form-it", geoConfig: {}, modes: {} } });
  const version = await prisma.formVersion.create({ data: { formId: form.id, version: 1, schema: { type: "object" }, publishedById: user.id } });
  base = {
    formVersionId: version.id,
    projectId: project.id,
    data: { nama: "Ani" },
    latitude: 3.3,
    longitude: 117.6,
    accuracy: 5,
    areaCode: null,
    wilkerstatVersionCode: null,
    answerWilkerstatVersionCode: null,
    mode: "ENUMERATOR",
    submittedById: user.id,
    photoUrls: ["/api/photos/a.jpg", "/api/photos/b.jpg"],
    statusNote: "Submission enumerator diterima",
  };
});

afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
});

describe("PrismaSubmissionRepository.createWithStatusLog", () => {
  it("menulis Submission, titik PostGIS, Attachment berurutan, dan StatusLog PENDING", async () => {
    const created = await repository.createWithStatusLog({ ...base, clientSubmissionId: "11111111-1111-4111-8111-111111111111" });
    expect(created.status).toBe("created");
    const id = (created as { id: string }).id;
    const row = await prisma.submission.findUniqueOrThrow({
      where: { id },
      include: { attachments: { orderBy: { orderIndex: "asc" } }, statusLogs: true },
    });
    expect(row).toMatchObject({ status: "PENDING", mode: "ENUMERATOR", formVersionId: base.formVersionId });
    expect(row.attachments.map((a) => [a.url, a.orderIndex])).toEqual([["/api/photos/a.jpg", 0], ["/api/photos/b.jpg", 1]]);
    expect(row.attachments[0].exif).toMatchObject({ latitude: 3.3, longitude: 117.6, accuracy: 5 });
    expect(row.statusLogs).toMatchObject([{ toStatus: "PENDING", note: "Submission enumerator diterima" }]);
    const geoms = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT (SELECT COUNT(*) FROM "Submission" WHERE id = ${id} AND geom IS NOT NULL)
           + (SELECT COUNT(*) FROM "Attachment" WHERE "submissionId" = ${id} AND geom IS NOT NULL) AS n`;
    expect(Number(geoms[0].n)).toBe(3);
  });

  it("constraint (submittedById, clientSubmissionId) → duplicate, tanpa baris kedua", async () => {
    const key = "22222222-2222-4222-8222-222222222222";
    await expect(Promise.resolve(repository.createWithStatusLog({ ...base, clientSubmissionId: key }))).resolves.toMatchObject({ status: "created" });
    await expect(Promise.resolve(repository.createWithStatusLog({ ...base, clientSubmissionId: key }))).resolves.toEqual({ status: "duplicate" });
    await expect(Promise.resolve(prisma.submission.count({ where: { clientSubmissionId: key } }))).resolves.toBe(1);
    await expect(Promise.resolve(repository.findByClientId(base.submittedById!, key))).resolves.toMatchObject({ formVersionId: base.formVersionId });
  });

  it("kegagalan di tengah transaksi me-rollback Submission, Attachment, dan StatusLog", async () => {
    const geometry = new PrismaSubmissionGeometryRepository(prisma);
    geometry.writeAttachmentPoint = async () => {
      throw new Error("geom gagal");
    };
    const failing = new PrismaSubmissionRepository(prisma, geometry);
    const key = "33333333-3333-4333-8333-333333333333";
    const scope = { submission: { project: { slug } } };
    const before = [await prisma.attachment.count({ where: scope }), await prisma.statusLog.count({ where: scope })];
    await expect(Promise.resolve(failing.createWithStatusLog({ ...base, clientSubmissionId: key }))).rejects.toThrow("geom gagal");
    await expect(Promise.resolve(prisma.submission.count({ where: { clientSubmissionId: key } }))).resolves.toBe(0);
    expect([await prisma.attachment.count({ where: scope }), await prisma.statusLog.count({ where: scope })]).toEqual(before);
  });
});
