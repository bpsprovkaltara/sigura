import type { RJSFSchema, UiSchema } from "@rjsf/utils";
import type { Actor } from "@/core/entities/actor";
import type { SubmissionFilters, SubmitEnvelope, SyncSubmitEnvelope } from "@/core/entities/submission";
import {
  getSubmissionStats,
  listPendingSubmissions,
  listSubmissions,
  listSubmissionsForExport,
} from "@/core/use-cases/submissions/read-submissions";
import { reviewSubmission } from "@/core/use-cases/submissions/review-submission";
import { submitEnumerator, submitPublic, type SubmitDeps } from "@/core/use-cases/submissions/submit-submission";
import { PrismaFormRepository } from "@/infrastructure/database/repositories/forms/prisma-form-repository";
import { PrismaAreaRepository } from "@/infrastructure/database/repositories/spatial/prisma-area-repository";
import { PrismaSubmissionGeometryRepository } from "@/infrastructure/database/repositories/spatial/prisma-submission-geometry";
import { PrismaSubmissionRepository } from "@/infrastructure/database/repositories/submissions/prisma-submission-repository";
import { prisma } from "@/lib/prisma";
import { deleteSavedImage, saveDataUrlImage } from "@/modules/attachments/photo-storage";
import { validateAnswers } from "@/modules/forms/validate";

const geometry = new PrismaSubmissionGeometryRepository(prisma);
const repository = new PrismaSubmissionRepository(prisma, geometry);
const submitDeps: SubmitDeps = {
  submissions: repository,
  forms: new PrismaFormRepository(prisma),
  areas: new PrismaAreaRepository(prisma),
  geometry,
  validateAnswers: (schema, answers, uiSchema) =>
    validateAnswers(schema as RJSFSchema, answers, uiSchema as UiSchema | undefined),
  savePhoto: saveDataUrlImage,
  deletePhoto: deleteSavedImage,
};

export function submissions() {
  return {
    list: (actor: Actor | null, projectId: string, options: Parameters<typeof listSubmissions>[3]) =>
      listSubmissions(repository, actor, projectId, options),
    forExport: (actor: Actor | null, projectId: string, filters: SubmissionFilters) =>
      listSubmissionsForExport(repository, actor, projectId, filters),
    pending: (actor: Actor | null, projectId: string) => listPendingSubmissions(repository, actor, projectId),
    stats: (actor: Actor | null, projectId: string) => getSubmissionStats(repository, actor, projectId),
    review: (actor: Actor | null, input: Parameters<typeof reviewSubmission>[2]) => reviewSubmission(repository, actor, input),
    /** Self-submission publik: tanpa session, rate limit di route. */
    submitPublic: (input: SubmitEnvelope) => submitPublic(submitDeps, input),
    /** Sync outbox enumerator: `userId` dari session, menjadi key idempotensi. */
    submitEnumerator: (input: SyncSubmitEnvelope, userId: string) => submitEnumerator(submitDeps, input, userId),
  };
}
