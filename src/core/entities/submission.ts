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

/** Envelope submit yang sudah lolos validasi bentuk di boundary. */
export interface SubmitEnvelope {
  formVersionId: string;
  projectSlug: string;
  formSlug: string;
  answers: Record<string, unknown>;
  areaVersionCode?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
}

export interface SyncSubmitEnvelope extends SubmitEnvelope {
  clientSubmissionId: string;
}

export interface SubmitFailure {
  success: false;
  status: number;
  error: string;
  code?: string;
  retryable?: boolean;
  details?: { path: string; message: string }[];
}

export type SubmitResult =
  | { success: true; submissionId: string; areaCode: string | null; duplicate?: boolean }
  | SubmitFailure;

/** Submission lama untuk replay idempoten `(submittedById, clientSubmissionId)`. */
export interface SubmissionRef {
  id: string;
  formVersionId: string;
  areaCode: string | null;
}

/** Semua yang ditulis satu submit: Submission, geometri, Attachment, dan StatusLog awal. */
export interface NewSubmission {
  clientSubmissionId?: string;
  formVersionId: string;
  projectId: string;
  data: Record<string, unknown>;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  areaCode: string | null;
  wilkerstatVersionCode: string | null;
  answerWilkerstatVersionCode: string | null;
  mode: "SELF" | "ENUMERATOR";
  submittedById: string | null;
  photoUrls: string[];
  statusNote: string;
}
