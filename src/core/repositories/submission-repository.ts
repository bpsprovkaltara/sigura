import type {
  PendingSubmission,
  ReviewDecision,
  SubmissionFilters,
  SubmissionRow,
  SubmissionStatus,
} from "@/core/entities/submission";

export interface SubmissionRepository {
  memberRole(userId: string, projectId: string): Promise<string | null>;

  findReviewRef(
    id: string,
  ): Promise<{ id: string; projectId: string; projectSlug: string; status: SubmissionStatus } | null>;
  /** Atomik: ubah status dan catat StatusLog dalam satu transaksi. */
  recordReview(input: {
    submissionId: string;
    fromStatus: SubmissionStatus;
    toStatus: ReviewDecision;
    changedById: string;
    note?: string;
  }): Promise<void>;

  listPage(projectId: string, filters: SubmissionFilters, page: { limit: number; offset: number }): Promise<SubmissionRow[]>;
  count(projectId: string, filters: SubmissionFilters): Promise<number>;
  listForExport(projectId: string, filters: SubmissionFilters, limit: number): Promise<SubmissionRow[]>;
  listPending(projectId: string): Promise<PendingSubmission[]>;
  countByStatus(projectId: string): Promise<{ status: string; count: number }[]>;
  /** Jumlah per FormVersion beserta nama form asalnya (bisa beberapa baris per form). */
  countByFormVersion(projectId: string): Promise<{ formName: string | null; count: number }[]>;
}
