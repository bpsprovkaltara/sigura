import {
  SUBMISSION_STATUSES,
  type PendingSubmission,
  type SubmissionFilters,
  type SubmissionRow,
  type SubmissionStats,
} from "@/core/entities/submission";
import type { SubmissionRepository } from "@/core/repositories/submission-repository";

export const EXPORT_ROW_LIMIT = 10000;

/** Status di luar enum (sentinel UI `__all__`, input asing) berarti tanpa filter status, bukan cast enum gagal. */
function knownStatus(filters: SubmissionFilters): SubmissionFilters {
  const known = (SUBMISSION_STATUSES as readonly string[]).includes(filters.status ?? "");
  return { ...filters, status: known ? filters.status : undefined };
}

export async function listSubmissions(
  repository: SubmissionRepository,
  projectId: string,
  options: SubmissionFilters & { page: number; pageSize: number },
): Promise<{ rows: SubmissionRow[]; total: number }> {
  const { page, pageSize, ...raw } = options;
  const filters = knownStatus(raw);
  const [rows, total] = await Promise.all([
    repository.listPage(projectId, filters, { limit: pageSize, offset: (page - 1) * pageSize }),
    repository.count(projectId, filters),
  ]);
  return { rows, total };
}

/** Semua baris cocok filter untuk ekspor CSV/GeoJSON, dibatasi EXPORT_ROW_LIMIT. */
export function listSubmissionsForExport(
  repository: SubmissionRepository,
  projectId: string,
  filters: SubmissionFilters,
): Promise<SubmissionRow[]> {
  return repository.listForExport(projectId, knownStatus(filters), EXPORT_ROW_LIMIT);
}

export function listPendingSubmissions(repository: SubmissionRepository, projectId: string): Promise<PendingSubmission[]> {
  return repository.listPending(projectId);
}

export async function getSubmissionStats(repository: SubmissionRepository, projectId: string): Promise<SubmissionStats> {
  const [byStatus, byFormVersion] = await Promise.all([
    repository.countByStatus(projectId),
    repository.countByFormVersion(projectId),
  ]);

  const byFormName = new Map<string, number>();
  for (const { formName, count } of byFormVersion) {
    const name = formName ?? "?";
    byFormName.set(name, (byFormName.get(name) ?? 0) + count);
  }

  return {
    total: byStatus.reduce((sum, row) => sum + row.count, 0),
    byStatus: Object.fromEntries(byStatus.map((row) => [row.status, row.count])),
    byForm: [...byFormName.entries()].map(([name, count]) => ({ name, count })),
  };
}
