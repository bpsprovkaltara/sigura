import type {
  NewSubmission,
  PendingSubmission,
  ReviewRecord,
  SubmissionFilters,
  SubmissionRef,
  SubmissionRow,
  SubmissionStatus,
} from "@/core/entities/submission";

export interface SubmissionRepository {
  findByClientId(submittedById: string, clientSubmissionId: string): Promise<SubmissionRef | null>;
  /**
   * Atomik: Submission, titik geometri, Attachment, dan StatusLog dalam satu transaksi.
   * `duplicate` = key idempotensi sudah dipakai request lain yang menang balapan.
   */
  createWithStatusLog(input: NewSubmission): Promise<{ status: "created"; id: string } | { status: "duplicate" }>;

  memberRole(userId: string, projectId: string): Promise<string | null>;

  findReviewRef(
    id: string,
  ): Promise<{ id: string; projectId: string; projectSlug: string; status: SubmissionStatus } | null>;
  /** Atomik: ubah status dan catat StatusLog dalam satu transaksi. */
  /** Ubah status hanya bila masih `fromStatus`, lalu catat StatusLog, atomik. false = sudah diubah request lain. */
  recordReview(input: ReviewRecord): Promise<boolean>;

  listPage(projectId: string, filters: SubmissionFilters, page: { limit: number; offset: number }): Promise<SubmissionRow[]>;
  count(projectId: string, filters: SubmissionFilters): Promise<number>;
  listForExport(projectId: string, filters: SubmissionFilters, limit: number): Promise<SubmissionRow[]>;
  listPending(projectId: string): Promise<PendingSubmission[]>;
  countByStatus(projectId: string): Promise<{ status: SubmissionStatus; count: number }[]>;
  /** Jumlah per FormVersion beserta nama form asalnya (bisa beberapa baris per form). */
  countByFormVersion(projectId: string): Promise<{ formName: string | null; count: number }[]>;
}
