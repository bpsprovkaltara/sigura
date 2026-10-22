import type { PrismaClient } from "@prisma/client";

/** Role ProjectMember user di satu kegiatan, atau null bila bukan anggota. Dipakai adapter forms dan submissions. */
export async function findMemberRole(prisma: PrismaClient, userId: string, projectId: string): Promise<string | null> {
  const member = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId, projectId } },
    select: { role: true },
  });
  return member?.role ?? null;
}
