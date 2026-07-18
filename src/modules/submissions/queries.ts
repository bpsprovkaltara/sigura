import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export interface ListSubmissionsOptions {
  status?: string;
  formId?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface SubmissionRow {
  id: string;
  data: Record<string, unknown>;
  status: string;
  createdAt: Date;
  areaCode: string | null;
  latitude: number | null;
  longitude: number | null;
  formVersion: number;
  formName: string;
}

function buildWhere(projectId: string, filters: { status?: string; formId?: string; search?: string }) {
  const conditions = [Prisma.sql`s."projectId" = ${projectId}`];
  if (filters.status) conditions.push(Prisma.sql`s.status = ${filters.status}::"SubmissionStatus"`);
  if (filters.formId) conditions.push(Prisma.sql`f.id = ${filters.formId}`);
  if (filters.search) conditions.push(Prisma.sql`s.data::text ILIKE ${`%${filters.search}%`}`);
  return Prisma.join(conditions, " AND ");
}

const EXPORT_ROW_LIMIT = 10000;

/** Semua baris cocok filter (tanpa pagination) — dipakai export CSV/GeoJSON. Dibatasi 10k baris. */
export async function listSubmissionsForExport(
  projectId: string,
  filters: { status?: string; formId?: string; search?: string }
) {
  const where = buildWhere(projectId, filters);
  return prisma.$queryRaw<SubmissionRow[]>`
    SELECT s.id, s.data, s.status::text, s."createdAt", s."areaCode", s.latitude, s.longitude,
           fv.version AS "formVersion", f.name AS "formName"
    FROM "Submission" s
    JOIN "FormVersion" fv ON fv.id = s."formVersionId"
    JOIN "Form" f ON f.id = fv."formId"
    WHERE ${where}
    ORDER BY s."createdAt" DESC
    LIMIT ${EXPORT_ROW_LIMIT}`;
}

export async function listSubmissions(projectId: string, opts: ListSubmissionsOptions) {
  const { status, formId, search, page, pageSize } = opts;
  const where = buildWhere(projectId, { status, formId, search });

  const rows = await prisma.$queryRaw<SubmissionRow[]>`
    SELECT s.id, s.data, s.status::text, s."createdAt", s."areaCode", s.latitude, s.longitude,
           fv.version AS "formVersion", f.name AS "formName"
    FROM "Submission" s
    JOIN "FormVersion" fv ON fv.id = s."formVersionId"
    JOIN "Form" f ON f.id = fv."formId"
    WHERE ${where}
    ORDER BY s."createdAt" DESC
    LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`;

  const [{ count }] = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*)::bigint AS count
    FROM "Submission" s
    JOIN "FormVersion" fv ON fv.id = s."formVersionId"
    JOIN "Form" f ON f.id = fv."formId"
    WHERE ${where}`;

  return { rows, total: Number(count) };
}

export async function getSubmissionStats(projectId: string) {
  const [byStatus, byForm] = await Promise.all([
    prisma.submission.groupBy({ by: ["status"], where: { projectId }, _count: true }),
    prisma.submission.groupBy({ by: ["formVersionId"], where: { projectId }, _count: true }),
  ]);

  const formVersionIds = byForm.map((f) => f.formVersionId);
  const versions = await prisma.formVersion.findMany({
    where: { id: { in: formVersionIds } },
    select: { id: true, form: { select: { id: true, name: true } } },
  });
  const formNameByVersionId = new Map(versions.map((v) => [v.id, v.form.name]));

  const byFormName = new Map<string, number>();
  for (const row of byForm) {
    const name = formNameByVersionId.get(row.formVersionId) ?? "?";
    byFormName.set(name, (byFormName.get(name) ?? 0) + row._count);
  }

  return {
    total: byStatus.reduce((sum, r) => sum + r._count, 0),
    byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r._count])) as Record<string, number>,
    byForm: [...byFormName.entries()].map(([name, count]) => ({ name, count })),
  };
}

export function listPendingSubmissions(projectId: string) {
  return prisma.submission.findMany({
    where: { projectId, status: "PENDING" },
    orderBy: { createdAt: "asc" },
    include: {
      formVersion: { select: { version: true, schema: true, form: { select: { name: true } } } },
      attachments: true,
    },
  });
}
