"use server";

import { getServerSession } from "next-auth/next";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function requireReviewer(projectId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  if (session.user.role === "ADMIN") return session.user;

  const member = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId: session.user.id, projectId } },
  });
  return member && (member.role === "MANAGER" || member.role === "REVIEWER") ? session.user : null;
}

export async function reviewSubmission(
  submissionId: string,
  decision: "APPROVED" | "REJECTED" | "REVISION",
  note?: string
) {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    select: { id: true, projectId: true, status: true, project: { select: { slug: true } } },
  });
  if (!submission) return { success: false as const, error: "Submission tidak ditemukan" };

  const user = await requireReviewer(submission.projectId);
  if (!user) return { success: false as const, error: "Tidak diizinkan" };

  if (submission.status !== "PENDING") {
    return { success: false as const, error: "Submission ini sudah direview" };
  }

  await prisma.$transaction([
    prisma.submission.update({ where: { id: submissionId }, data: { status: decision } }),
    prisma.statusLog.create({
      data: {
        submissionId,
        fromStatus: submission.status,
        toStatus: decision,
        changedById: user.id,
        note,
      },
    }),
  ]);

  revalidatePath(`/kegiatan/${submission.project.slug}/review`);
  return { success: true as const };
}
