export const SUBMISSION_STATUSES = ["DRAFT", "PENDING", "APPROVED", "REJECTED", "REVISION"] as const;

export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const REVIEW_DECISIONS = ["APPROVED", "REJECTED", "REVISION"] as const;

export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

/** Satu keputusan review: transisi status beserta reviewer, dicatat di StatusLog. */
export interface ReviewRecord {
  submissionId: string;
  fromStatus: SubmissionStatus;
  toStatus: ReviewDecision;
  changedById: string;
  note?: string;
}

/** Baris tabel data/ekspor: submission bersama nomor dan nama form versi asalnya. */
export interface SubmissionRow {
  id: string;
  data: Record<string, unknown>;
  status: SubmissionStatus;
  createdAt: Date;
  areaCode: string | null;
  latitude: number | null;
  longitude: number | null;
  formVersion: number;
  formName: string;
}

export interface SubmissionFilters {
  status?: string;
  formId?: string;
  search?: string;
}

export interface PendingSubmission {
  id: string;
  data: unknown;
  latitude: number | null;
  longitude: number | null;
  areaCode: string | null;
  status: SubmissionStatus;
  createdAt: Date;
  formVersion: { version: number; schema: unknown; form: { name: string } };
  attachments: { id: string; url: string; orderIndex: number }[];
}

export interface SubmissionStats {
  total: number;
  byStatus: Record<string, number>;
  byForm: { name: string; count: number }[];
}
