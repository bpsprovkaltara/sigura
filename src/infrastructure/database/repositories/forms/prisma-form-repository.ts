import { Prisma, type PrismaClient } from "@prisma/client";
import type {
  Assignment,
  Form,
  FormVersion,
  FormWithAssignments,
  PublishedForm,
  SubmissionFormVersion,
  UserAssignment,
  UserRef,
} from "@/core/entities/form";
import type { FormRepository, NewForm, NewFormVersion } from "@/core/repositories/form-repository";
import { findMemberRole } from "@/infrastructure/database/repositories/projects/member-role";
import { conflictOnUnique } from "@/infrastructure/database/unique-violation";

function json(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function nullableJson(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  return value == null ? Prisma.JsonNull : (value as Prisma.InputJsonValue);
}

export class PrismaFormRepository implements FormRepository {
  constructor(private readonly prisma: PrismaClient) {}

  memberRole(userId: string, projectId: string): Promise<string | null> {
    return findMemberRole(this.prisma, userId, projectId);
  }

  findPublished(projectSlug: string, formSlug: string): Promise<PublishedForm | null> {
    return this.prisma.form.findFirst({
      where: { slug: formSlug, isActive: true, project: { slug: projectSlug } },
      include: {
        project: { select: { id: true, name: true, slug: true, status: true } },
        versions: { orderBy: { version: "desc" }, take: 1 },
      },
    });
  }

  findWithAssignments(projectSlug: string, formSlug: string): Promise<FormWithAssignments | null> {
    return this.prisma.form.findFirst({
      where: { slug: formSlug, project: { slug: projectSlug } },
      include: {
        project: { select: { id: true, name: true, slug: true } },
        assignments: {
          include: { user: { select: { id: true, name: true, email: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    });
  }

  async findFormRef(formId: string): Promise<{ projectId: string; projectSlug: string; formSlug: string } | null> {
    const form = await this.prisma.form.findUnique({
      where: { id: formId },
      select: { projectId: true, slug: true, project: { select: { slug: true } } },
    });
    return form ? { projectId: form.projectId, projectSlug: form.project.slug, formSlug: form.slug } : null;
  }

  async formSlugExists(projectId: string, slug: string): Promise<boolean> {
    return (await this.prisma.form.count({ where: { projectId, slug } })) > 0;
  }

  createForm(input: NewForm): Promise<Form> {
    return conflictOnUnique(
      () => this.prisma.form.create({ data: { ...input, geoConfig: json(input.geoConfig), modes: json(input.modes) } }),
      "Slug sudah dipakai di kegiatan ini",
    );
  }

  async projectSlug(projectId: string): Promise<string | null> {
    const project = await this.prisma.project.findUnique({ where: { id: projectId }, select: { slug: true } });
    return project?.slug ?? null;
  }

  async latestVersionNumber(formId: string): Promise<number | null> {
    const latest = await this.prisma.formVersion.findFirst({
      where: { formId },
      orderBy: { version: "desc" },
      select: { version: true },
    });
    return latest?.version ?? null;
  }

  createVersion(input: NewFormVersion): Promise<FormVersion> {
    // Nomor versi = terakhir + 1 dibaca terpisah; publish bersamaan menabrak @@unique([formId, version]).
    return conflictOnUnique(
      () =>
        this.prisma.formVersion.create({
          data: {
            ...input,
            schema: json(input.schema),
            uiSchema: nullableJson(input.uiSchema),
            builderConfig: nullableJson(input.builderConfig),
          },
        }),
      "Versi baru saja dipublish, muat ulang",
    );
  }

  searchByName(query: string, take: number) {
    return this.prisma.form.findMany({
      where: { name: { contains: query, mode: "insensitive" } },
      select: { name: true, slug: true, project: { select: { name: true, slug: true } } },
      take,
    });
  }

  findVersionForSubmission(formVersionId: string): Promise<SubmissionFormVersion | null> {
    return this.prisma.formVersion.findUnique({
      where: { id: formVersionId },
      select: {
        id: true,
        schema: true,
        uiSchema: true,
        form: {
          select: {
            id: true,
            slug: true,
            isActive: true,
            modes: true,
            geoConfig: true,
            project: { select: { id: true, slug: true, status: true } },
          },
        },
      },
    });
  }

  listActiveEnumerators(): Promise<UserRef[]> {
    return this.prisma.user.findMany({
      where: { role: "ENUMERATOR", isActive: true },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    });
  }

  listUserAssignments(userId: string): Promise<UserAssignment[]> {
    return this.prisma.assignment.findMany({
      where: { userId },
      include: { form: { include: { project: { select: { name: true, slug: true, status: true } } } } },
    });
  }

  async assignedAreaCodes(userId: string, formId: string): Promise<string[]> {
    const rows = await this.prisma.assignment.findMany({ where: { userId, formId }, select: { areaCode: true } });
    return rows.map((row) => row.areaCode);
  }

  async userRole(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    return user?.role ?? null;
  }

  async assignmentExists(input: { userId: string; formId: string; areaCode: string }): Promise<boolean> {
    return (await this.prisma.assignment.count({ where: input })) > 0;
  }

  createAssignment(input: { userId: string; formId: string; areaCode: string }): Promise<Assignment> {
    return this.prisma.assignment.create({ data: input });
  }

  async findAssignmentRef(id: string): Promise<{ projectId: string; projectSlug: string } | null> {
    const assignment = await this.prisma.assignment.findUnique({
      where: { id },
      select: { form: { select: { projectId: true, project: { select: { slug: true } } } } },
    });
    return assignment ? { projectId: assignment.form.projectId, projectSlug: assignment.form.project.slug } : null;
  }

  async deleteAssignment(id: string): Promise<void> {
    await this.prisma.assignment.delete({ where: { id } });
  }
}
