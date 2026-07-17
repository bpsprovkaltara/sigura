import { prisma } from "@/lib/prisma";

export function listPendingSubmissions(projectId: string) {
  return prisma.submission.findMany({
    where: { projectId, status: "PENDING" },
    orderBy: { createdAt: "asc" },
    include: {
      formVersion: { select: { version: true, schema: true, form: { select: { name: true } } } },
      attachments: true,
    },
  });
}
