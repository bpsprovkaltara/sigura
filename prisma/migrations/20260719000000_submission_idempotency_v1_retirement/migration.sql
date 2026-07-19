-- Runtime cutover support. The legacy tables are deliberately not dropped here:
-- scripts/retire-v1.ts owns that destructive, backup-gated operation.
ALTER TABLE "Submission"
  ADD COLUMN IF NOT EXISTS "clientSubmissionId" TEXT,
  ADD COLUMN IF NOT EXISTS "answerWilkerstatVersionCode" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Submission_submittedById_clientSubmissionId_key"
  ON "Submission"("submittedById", "clientSubmissionId");
