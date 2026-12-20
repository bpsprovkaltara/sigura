import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { PrismaClient } from "@prisma/client";
import { PrismaProjectRepository } from "@/infrastructure/database/repositories/projects/prisma-project-repository";
import { integrationDatabaseUrl } from "../support/integration-database";

const slug = "it-project-repository";
let prisma: PrismaClient;
let repository: PrismaProjectRepository;
let userId: string;

// Kunci slug/email tetap: aman bila beforeAll gagal (id undefined = tanpa filter di Prisma)
// dan membersihkan sisa run yang crash.
async function cleanup() {
  await prisma.projectMember.deleteMany({ where: { project: { slug } } });
  await prisma.project.deleteMany({ where: { slug } });
  await prisma.user.deleteMany({ where: { email: `${slug}@example.test` } });
}

beforeAll(async () => {
  prisma = new PrismaClient({ datasources: { db: { url: integrationDatabaseUrl() } } });
  await cleanup();
  repository = new PrismaProjectRepository(prisma);
  const user = await prisma.user.create({
    data: { email: `${slug}@example.test`, name: "Admin IT", role: "ADMIN", password: "x" },
  });
  userId = user.id;
});

afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
});

describe("PrismaProjectRepository", () => {
  it("create menyimpan project dan menjadikan pembuat MANAGER", async () => {
    const project = await repository.create({ name: "IT Project", slug, status: "ACTIVE", createdById: userId });
    expect(project).toMatchObject({ slug, status: "ACTIVE", createdById: userId, description: null });
    const members = await prisma.projectMember.findMany({ where: { projectId: project.id } });
    expect(members).toMatchObject([{ userId, role: "MANAGER" }]);
    await expect(Promise.resolve(repository.slugExists(slug))).resolves.toBe(true);
  });

  it("slug ganda yang lolos pre-check → CONFLICT, bukan error Prisma", async () => {
    await expect(Promise.resolve(repository.create({ name: "Ganda", slug, status: "ACTIVE", createdById: userId }))).rejects.toMatchObject({
      code: "CONFLICT",
      message: "Slug sudah dipakai",
    });
  });

  it("list dan findBySlug mengembalikan bentuk yang dipakai halaman kegiatan", async () => {
    const rows = await repository.list({ search: "it proj", status: "ACTIVE" });
    expect(rows.find((row) => row.slug === slug)).toMatchObject({
      _count: { forms: 0, submissions: 0 },
      createdBy: { name: "Admin IT" },
    });
    await expect(Promise.resolve(repository.list({ search: "it proj", status: "CLOSED" }))).resolves.not.toContainEqual(
      expect.objectContaining({ slug }),
    );
    await expect(Promise.resolve(repository.findBySlug(slug))).resolves.toMatchObject({ slug, forms: [], _count: { submissions: 0 } });
    await expect(Promise.resolve(repository.findBySlug("tidak-ada"))).resolves.toBeNull();
  });
});
