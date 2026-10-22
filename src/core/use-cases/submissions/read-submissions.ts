import {
  SUBMISSION_STATUSES,
  type PendingSubmission,
  type SubmissionFilters,
  type SubmissionRow,
  type SubmissionStats,
} from "@/core/entities/submission";
import type { Actor } from "@/core/entities/actor";
import { AppError } from "@/core/errors/app-error";
import type { SubmissionRepository } from "@/core/repositories/submission-repository";

export const EXPORT_ROW_LIMIT = 10000;
export const MAX_PAGE_SIZE = 200;

/** Bilangan bulat dalam [min, max]; nilai tak hingga, NaN, atau di luar integer aman jatuh ke `fallback`. */
function clampInt(value: number, min: number, max: number, fallback: number): number {
  const n = Math.floor(value);
  if (!Number.isSafeInteger(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Data submission lintas kegiatan hanya untuk ADMIN, sama dengan gate halaman admin. */
function requireAdmin(actor: Actor | null): void {
  if (actor?.role !== "ADMIN") throw new AppError("FORBIDDEN", "Tidak diizinkan");
}

/** Status di luar enum (sentinel UI `__all__`, input asing) berarti tanpa filter status, bukan cast enum gagal. */
function knownStatus(filters: SubmissionFilters): SubmissionFilters {
  const known = (SUBMISSION_STATUSES as readonly string[]).includes(filters.status ?? "");
  return { ...filters, status: known ? filters.status : undefined };
}

export async function listSubmissions(
  repository: SubmissionRepository,
  actor: Actor | null,
  projectId: string,
  options: SubmissionFilters & { page: number; pageSize: number },
): Promise<{ rows: SubmissionRow[]; total: number; page: number }> {
  requireAdmin(actor);
  const { page: rawPage, pageSize: rawPageSize, ...raw } = options;
  // Query string halaman data (`?page=1e400`) tidak boleh menjadi offset Infinity atau melewati bigint.
  const page = clampInt(rawPage, 1, Number.MAX_SAFE_INTEGER, 1);
  const pageSize = clampInt(rawPageSize, 1, MAX_PAGE_SIZE, MAX_PAGE_SIZE);
  const filters = knownStatus(raw);
  const [rows, total] = await Promise.all([
    repository.listPage(projectId, filters, { limit: pageSize, offset: (page - 1) * pageSize }),
    repository.count(projectId, filters),
  ]);
  return { rows, total, page };
}

/** Semua baris cocok filter untuk ekspor CSV/GeoJSON, dibatasi EXPORT_ROW_LIMIT. */
export async function listSubmissionsForExport(
  repository: SubmissionRepository,
  actor: Actor | null,
  projectId: string,
  filters: SubmissionFilters,
): Promise<SubmissionRow[]> {
  requireAdmin(actor);
  return repository.listForExport(projectId, knownStatus(filters), EXPORT_ROW_LIMIT);
}

export async function listPendingSubmissions(
  repository: SubmissionRepository,
  actor: Actor | null,
  projectId: string,
): Promise<PendingSubmission[]> {
  requireAdmin(actor);
  return repository.listPending(projectId);
}

export async function getSubmissionStats(
  repository: SubmissionRepository,
  actor: Actor | null,
  projectId: string,
): Promise<SubmissionStats> {
  requireAdmin(actor);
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
