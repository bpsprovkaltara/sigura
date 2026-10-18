import type { Prisma } from "@prisma/client";
import { detectArea } from "@/core/use-cases/submissions/detect-area";
import type { SubmissionGeometryTransaction } from "@/core/repositories/submission-geometry-repository";
import { PrismaSubmissionGeometryRepository } from "@/infrastructure/database/repositories/spatial/prisma-submission-geometry";
import { prisma } from "@/lib/prisma";

const repository = new PrismaSubmissionGeometryRepository(prisma);

export function spatial() {
  return {
    detectArea: (latitude: number, longitude: number) => detectArea(repository, latitude, longitude),
    writeSubmissionPoint: (
      tx: Prisma.TransactionClient,
      submissionId: string,
      longitude: number,
      latitude: number,
    ) =>
      repository.writeSubmissionPoint(
        tx as unknown as SubmissionGeometryTransaction,
        submissionId,
        longitude,
        latitude,
      ),
    writeAttachmentPoint: (
      tx: Prisma.TransactionClient,
      attachmentId: string,
      longitude: number,
      latitude: number,
    ) =>
      repository.writeAttachmentPoint(
        tx as unknown as SubmissionGeometryTransaction,
        attachmentId,
        longitude,
        latitude,
      ),
  };
}
