import { Prisma, type PrismaClient } from "@prisma/client";
import type {
  NewSubmission,
  PendingSubmission,
  ReviewRecord,
  SubmissionFilters,
  SubmissionRef,
  SubmissionRow,
  SubmissionStatus,
} from "@/core/entities/submission";
import type {
  SubmissionGeometryRepository,
  SubmissionGeometryTransaction,
} from "@/core/repositories/submission-geometry-repository";
import type { SubmissionRepository } from "@/core/repositories/submission-repository";
import { findMemberRole } from "@/infrastructure/database/repositories/projects/member-role";
import { isUniqueViolation } from "@/infrastructure/database/unique-violation";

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
  constructor(
    private readonly prisma: PrismaClient,
    /** Titik PostGIS ditulis adapter spasial di dalam transaksi submit. */
    private readonly geometry: SubmissionGeometryRepository,
  ) {}

  findByClientId(submittedById: string, clientSubmissionId: string): Promise<SubmissionRef | null> {
    return this.prisma.submission.findUnique({
      where: { submittedById_clientSubmissionId: { submittedById, clientSubmissionId } },
      select: { id: true, formVersionId: true, areaCode: true },
    });
  }

  async createWithStatusLog(input: NewSubmission): Promise<{ status: "created"; id: string } | { status: "duplicate" }> {
    const { photoUrls, statusNote, ...fields } = input;
    const point = input.latitude != null && input.longitude != null ? { latitude: input.latitude, longitude: input.longitude } : null;
    try {
      const id = await this.prisma.$transaction(async (tx) => {
        const geometryTx = tx as unknown as SubmissionGeometryTransaction;
        const submission = await tx.submission.create({
          data: { ...fields, data: fields.data as Prisma.InputJsonValue, status: "PENDING" },
        });
        if (point) await this.geometry.writeSubmissionPoint(geometryTx, submission.id, point.longitude, point.latitude);

        for (const [orderIndex, url] of photoUrls.entries()) {
          const attachment = await tx.attachment.create({
            data: {
              submissionId: submission.id,
              url,
              orderIndex,
              exif: point
                ? { ...point, accuracy: input.accuracy, capturedAt: new Date().toISOString() }
                : undefined,
            },
          });
          if (point) await this.geometry.writeAttachmentPoint(geometryTx, attachment.id, point.longitude, point.latitude);
        }

        await tx.statusLog.create({ data: { submissionId: submission.id, toStatus: "PENDING", note: statusNote } });
        return submission.id;
      });
      return { status: "created", id };
    } catch (error) {
      if (isUniqueViolation(error)) return { status: "duplicate" };
      throw error;
    }
  }

  memberRole(userId: string, projectId: string): Promise<string | null> {
    return findMemberRole(this.prisma, userId, projectId);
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

  recordReview(input: ReviewRecord): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      // Update bersyarat: reviewer kedua yang membaca PENDING bersamaan mendapat count 0.
      const { count } = await tx.submission.updateMany({
        where: { id: input.submissionId, status: input.fromStatus },
        data: { status: input.toStatus },
      });
      if (count === 0) return false;
      await tx.statusLog.create({ data: input });
      return true;
    });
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
        formVersion: { select: { version: true, form: { select: { name: true } } } },
        attachments: { select: { id: true, url: true, orderIndex: true }, orderBy: { orderIndex: "asc" } },
      },
    });
  }

  async countByStatus(projectId: string): Promise<{ status: SubmissionStatus; count: number }[]> {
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
