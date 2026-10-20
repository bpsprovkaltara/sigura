import type { Actor } from "@/core/entities/actor";
import type { SubmissionFilters } from "@/core/entities/submission";
import {
  getSubmissionStats,
  listPendingSubmissions,
  listSubmissions,
  listSubmissionsForExport,
} from "@/core/use-cases/submissions/read-submissions";
import { reviewSubmission } from "@/core/use-cases/submissions/review-submission";
import { PrismaSubmissionRepository } from "@/infrastructure/database/repositories/submissions/prisma-submission-repository";
import { prisma } from "@/lib/prisma";

const repository = new PrismaSubmissionRepository(prisma);

export function submissions() {
  return {
    list: (projectId: string, options: Parameters<typeof listSubmissions>[2]) => listSubmissions(repository, projectId, options),
    forExport: (projectId: string, filters: SubmissionFilters) => listSubmissionsForExport(repository, projectId, filters),
    pending: (projectId: string) => listPendingSubmissions(repository, projectId),
    stats: (projectId: string) => getSubmissionStats(repository, projectId),
    review: (actor: Actor | null, input: Parameters<typeof reviewSubmission>[2]) => reviewSubmission(repository, actor, input),
  };
}
