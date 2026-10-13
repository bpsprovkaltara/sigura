import { type Prisma, type PrismaClient } from "@prisma/client";
import type {
  SubmissionGeometryRepository,
  SubmissionGeometryTransaction,
} from "@/core/repositories/submission-geometry-repository";

function transactionClient(tx: SubmissionGeometryTransaction): Prisma.TransactionClient {
  return tx as unknown as Prisma.TransactionClient;
}

export class PrismaSubmissionGeometryRepository implements SubmissionGeometryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findActiveVersion(): Promise<{ id: string; code: string } | null> {
    return this.prisma.wilkerstatVersion.findFirst({
      where: { status: "ACTIVE" },
      select: { id: true, code: true },
    });
  }

  async findContainingSls(
    versionId: string,
    latitude: number,
    longitude: number,
  ): Promise<{ code: string; name: string } | null> {
    const rows = await this.prisma.$queryRaw<{ code: string; name: string }[]>`
      SELECT code, name
      FROM "Area"
      WHERE "versionId" = ${versionId}
        AND level = 'SLS'::"AreaLevel"
        AND geom IS NOT NULL
        AND ST_Contains(geom, ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326))
      LIMIT 1`;
    return rows[0] ?? null;
  }

  async writeSubmissionPoint(
    tx: SubmissionGeometryTransaction,
    submissionId: string,
    longitude: number,
    latitude: number,
  ): Promise<void> {
    await transactionClient(tx).$executeRaw`
      UPDATE "Submission" SET geom = ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)
      WHERE id = ${submissionId}`;
  }

  async writeAttachmentPoint(
    tx: SubmissionGeometryTransaction,
    attachmentId: string,
    longitude: number,
    latitude: number,
  ): Promise<void> {
    await transactionClient(tx).$executeRaw`
      UPDATE "Attachment" SET geom = ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)
      WHERE id = ${attachmentId}`;
  }
}
