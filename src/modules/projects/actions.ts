"use server";

import { getServerSession } from "next-auth/next";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createProjectSchema, type CreateProjectInput } from "./schema";

export async function createProject(input: CreateProjectInput) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") {
    return { success: false as const, error: "Tidak diizinkan" };
  }

  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }

  const existing = await prisma.project.findUnique({ where: { slug: parsed.data.slug } });
  if (existing) {
    return { success: false as const, error: "Slug sudah dipakai" };
  }

  const project = await prisma.project.create({
    data: {
      ...parsed.data,
      status: "ACTIVE",
      createdById: session.user.id,
      members: { create: { userId: session.user.id, role: "MANAGER" } },
    },
  });

  revalidatePath("/kegiatan");
  return { success: true as const, project };
}
