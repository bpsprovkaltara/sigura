"use server";

import { getServerSession } from "next-auth/next";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createFormSchema, publishFormVersionSchema, type CreateFormInput, type PublishFormVersionInput } from "./schema";
import { fieldConfigsToSchema } from "./palette";

async function requireProjectManager(projectId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  if (session.user.role === "ADMIN") return session.user;

  const member = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId: session.user.id, projectId } },
  });
  return member?.role === "MANAGER" ? session.user : null;
}

export async function createForm(input: CreateFormInput) {
  const parsed = createFormSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }
  const {
    projectId,
    name,
    slug,
    description,
    location,
    photosMin,
    photosMax,
    enumerator,
    selfSubmission,
    enforceArea,
    geotagPhoto,
  } = parsed.data;

  const user = await requireProjectManager(projectId);
  if (!user) return { success: false as const, error: "Tidak diizinkan" };

  const existing = await prisma.form.findUnique({ where: { projectId_slug: { projectId, slug } } });
  if (existing) return { success: false as const, error: "Slug sudah dipakai di kegiatan ini" };

  const form = await prisma.form.create({
    data: {
      projectId,
      name,
      slug,
      description,
      geoConfig: { location, photos: { min: photosMin, max: photosMax }, geotagPhoto, enforceArea },
      modes: { enumerator, selfSubmission },
    },
  });

  const project = await prisma.project.findUnique({ where: { id: projectId }, select: { slug: true } });
  revalidatePath(`/kegiatan/${project?.slug}`);
  return { success: true as const, form };
}

export async function publishFormVersion(input: PublishFormVersionInput) {
  const parsed = publishFormVersionSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }
  const { formId, fields } = parsed.data;

  const form = await prisma.form.findUnique({ where: { id: formId }, select: { projectId: true, slug: true, project: { select: { slug: true } } } });
  if (!form) return { success: false as const, error: "Form tidak ditemukan" };

  const user = await requireProjectManager(form.projectId);
  if (!user) return { success: false as const, error: "Tidak diizinkan" };

  const keys = fields.map((f) => f.key);
  if (new Set(keys).size !== keys.length) {
    return { success: false as const, error: "Key field tidak boleh duplikat" };
  }

  const { schema, uiSchema } = fieldConfigsToSchema(fields);

  const latest = await prisma.formVersion.findFirst({ where: { formId }, orderBy: { version: "desc" } });
  const version = await prisma.formVersion.create({
    data: {
      formId,
      version: (latest?.version ?? 0) + 1,
      schema,
      uiSchema,
      builderConfig: fields,
      publishedById: user.id,
    },
  });

  revalidatePath(`/kegiatan/${form.project.slug}`);
  return { success: true as const, version };
}

export async function createAssignment(input: { formId: string; userId: string; areaCode: string }) {
  const form = await prisma.form.findUnique({
    where: { id: input.formId },
    select: { projectId: true, project: { select: { slug: true } } },
  });
  if (!form) return { success: false as const, error: "Form tidak ditemukan" };

  const user = await requireProjectManager(form.projectId);
  if (!user) return { success: false as const, error: "Tidak diizinkan" };

  const target = await prisma.user.findUnique({ where: { id: input.userId }, select: { role: true } });
  if (!target) return { success: false as const, error: "User tidak ditemukan" };

  const existing = await prisma.assignment.findUnique({
    where: { userId_formId_areaCode: { userId: input.userId, formId: input.formId, areaCode: input.areaCode } },
  });
  if (existing) return { success: false as const, error: "Assignment ini sudah ada" };

  const assignment = await prisma.assignment.create({ data: input });
  revalidatePath(`/kegiatan/${form.project.slug}/${input.formId}/assignments`);
  return { success: true as const, assignment };
}

export async function deleteAssignment(id: string) {
  const assignment = await prisma.assignment.findUnique({
    where: { id },
    select: { form: { select: { projectId: true, project: { select: { slug: true } } } } },
  });
  if (!assignment) return { success: false as const, error: "Assignment tidak ditemukan" };

  const user = await requireProjectManager(assignment.form.projectId);
  if (!user) return { success: false as const, error: "Tidak diizinkan" };

  await prisma.assignment.delete({ where: { id } });
  revalidatePath(`/kegiatan/${assignment.form.project.slug}`);
  return { success: true as const };
}
