import type { Actor } from "@/core/entities/actor";
import { REVIEW_DECISIONS, type ReviewDecision } from "@/core/entities/submission";
import { AppError } from "@/core/errors/app-error";
import type { SubmissionRepository } from "@/core/repositories/submission-repository";
import { requireReviewer } from "@/core/services/submission-access";

/** Hanya submission PENDING yang bisa direview; setiap keputusan tercatat di StatusLog. */
export async function reviewSubmission(
  repository: SubmissionRepository,
  actor: Actor | null,
  input: { submissionId: string; decision: ReviewDecision; note?: string },
): Promise<{ projectSlug: string }> {
  if (!REVIEW_DECISIONS.includes(input.decision)) throw new AppError("VALIDATION", "Keputusan review tidak valid");
  const submission = await repository.findReviewRef(input.submissionId);
  if (!submission) throw new AppError("NOT_FOUND", "Submission tidak ditemukan");
  const reviewer = await requireReviewer((u, p) => repository.memberRole(u, p), actor, submission.projectId);

  if (submission.status !== "PENDING") throw new AppError("CONFLICT", "Submission ini sudah direview");

  // Cek di atas memberi pesan cepat; recordReview menjamin atomik bila dua reviewer lolos bersamaan.
  const applied = await repository.recordReview({
    submissionId: submission.id,
    fromStatus: submission.status,
    toStatus: input.decision,
    changedById: reviewer.id,
    note: input.note,
  });
  if (!applied) throw new AppError("CONFLICT", "Submission ini sudah direview");
  return { projectSlug: submission.projectSlug };
}
