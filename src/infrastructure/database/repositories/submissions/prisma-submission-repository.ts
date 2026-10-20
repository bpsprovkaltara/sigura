import { Prisma, type PrismaClient } from "@prisma/client";
import type {
  PendingSubmission,
  ReviewDecision,
  SubmissionFilters,
  SubmissionRow,
  SubmissionStatus,
} from "@/core/entities/submission";
import type { SubmissionRepository } from "@/core/repositories/submission-repository";

function where(projectId: string, filters: SubmissionFilters): Prisma.Sql {
  const conditions = [Prisma.sql`s."projectId" = ${projectId}`];
  if (filters.status) conditions.push(Prisma.sql`s.status = ${filters.status}::"SubmissionStatus"`);
  if (filters.formId) conditions.push(Prisma.sql`f.id = ${filters.formId}`);
  if (filters.search) conditions.push(Prisma.sql`s.data::text ILIKE ${`%${filters.search}%`}`);
  return Prisma.join(conditions, " AND ");
}

const rowSelect = Prisma.sql`
  SELECT s.id, s.data, s.status::text, s."createdAt", s."areaCode", s.latitude, s.longitude,
         fv.version AS "formVersion", f.name AS "formName"
  FROM "Submission" s
  JOIN "FormVersion" fv ON fv.id = s."formVersionId"
  JOIN "Form" f ON f.id = fv."formId"`;

export class PrismaSubmissionRepository implements SubmissionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async memberRole(userId: string, projectId: string): Promise<string | null> {
    const member = await this.prisma.projectMember.findUnique({
      where: { userId_projectId: { userId, projectId } },
      select: { role: true },
    });
    return member?.role ?? null;
  }

  async findReviewRef(id: string) {
    const submission = await this.prisma.submission.findUnique({
      where: { id },
      select: { id: true, projectId: true, status: true, project: { select: { slug: true } } },
    });
    return submission
      ? { id: submission.id, projectId: submission.projectId, projectSlug: submission.project.slug, status: submission.status }
      : null;
  }

  async recordReview(input: {
    submissionId: string;
    fromStatus: SubmissionStatus;
    toStatus: ReviewDecision;
    changedById: string;
    note?: string;
  }): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.submission.update({ where: { id: input.submissionId }, data: { status: input.toStatus } }),
      this.prisma.statusLog.create({ data: input }),
    ]);
  }

  listPage(projectId: string, filters: SubmissionFilters, page: { limit: number; offset: number }): Promise<SubmissionRow[]> {
    return this.prisma.$queryRaw<SubmissionRow[]>`
      ${rowSelect}
      WHERE ${where(projectId, filters)}
      ORDER BY s."createdAt" DESC
      LIMIT ${page.limit} OFFSET ${page.offset}`;
  }

  async count(projectId: string, filters: SubmissionFilters): Promise<number> {
    const [{ count }] = await this.prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint AS count
      FROM "Submission" s
      JOIN "FormVersion" fv ON fv.id = s."formVersionId"
      JOIN "Form" f ON f.id = fv."formId"
      WHERE ${where(projectId, filters)}`;
    return Number(count);
  }

  listForExport(projectId: string, filters: SubmissionFilters, limit: number): Promise<SubmissionRow[]> {
    return this.prisma.$queryRaw<SubmissionRow[]>`
      ${rowSelect}
      WHERE ${where(projectId, filters)}
      ORDER BY s."createdAt" DESC
      LIMIT ${limit}`;
  }

  listPending(projectId: string): Promise<PendingSubmission[]> {
    return this.prisma.submission.findMany({
      where: { projectId, status: "PENDING" },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        data: true,
        latitude: true,
        longitude: true,
        areaCode: true,
        status: true,
        createdAt: true,
        formVersion: { select: { version: true, schema: true, form: { select: { name: true } } } },
        attachments: { select: { id: true, url: true, orderIndex: true } },
      },
    });
  }

  async countByStatus(projectId: string): Promise<{ status: string; count: number }[]> {
    const rows = await this.prisma.submission.groupBy({ by: ["status"], where: { projectId }, _count: true });
    return rows.map((row) => ({ status: row.status, count: row._count }));
  }

  async countByFormVersion(projectId: string): Promise<{ formName: string | null; count: number }[]> {
    const rows = await this.prisma.submission.groupBy({ by: ["formVersionId"], where: { projectId }, _count: true });
    const versions = await this.prisma.formVersion.findMany({
      where: { id: { in: rows.map((row) => row.formVersionId) } },
      select: { id: true, form: { select: { name: true } } },
    });
    const nameById = new Map(versions.map((version) => [version.id, version.form.name]));
    return rows.map((row) => ({ formName: nameById.get(row.formVersionId) ?? null, count: row._count }));
  }
}
