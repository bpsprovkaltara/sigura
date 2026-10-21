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

export interface NewForm {
  projectId: string;
  name: string;
  slug: string;
  description?: string;
  geoConfig: unknown;
  modes: unknown;
}

export interface NewFormVersion {
  formId: string;
  version: number;
  schema: unknown;
  uiSchema: unknown;
  builderConfig: unknown;
  publishedById: string;
}

export interface FormRepository {
  // Otorisasi
  memberRole(userId: string, projectId: string): Promise<string | null>;

  // Form
  findPublished(projectSlug: string, formSlug: string): Promise<PublishedForm | null>;
  findWithAssignments(projectSlug: string, formSlug: string): Promise<FormWithAssignments | null>;
  findFormRef(formId: string): Promise<{ projectId: string; projectSlug: string; formSlug: string } | null>;
  formSlugExists(projectId: string, slug: string): Promise<boolean>;
  /** Nama mengandung `query` tanpa peka huruf, maksimal `take` baris. */
  searchByName(query: string, take: number): Promise<{ name: string; slug: string; project: { name: string; slug: string } }[]>;
  createForm(input: NewForm): Promise<Form>;
  projectSlug(projectId: string): Promise<string | null>;

  // FormVersion
  latestVersionNumber(formId: string): Promise<number | null>;
  createVersion(input: NewFormVersion): Promise<FormVersion>;
  findVersionForSubmission(formVersionId: string): Promise<SubmissionFormVersion | null>;

  // Assignment
  listActiveEnumerators(): Promise<UserRef[]>;
  listUserAssignments(userId: string): Promise<UserAssignment[]>;
  assignedAreaCodes(userId: string, formId: string): Promise<string[]>;
  /** Role global user, atau null bila user tidak ada. */
  userRole(userId: string): Promise<string | null>;
  assignmentExists(input: { userId: string; formId: string; areaCode: string }): Promise<boolean>;
  createAssignment(input: { userId: string; formId: string; areaCode: string }): Promise<Assignment>;
  findAssignmentRef(id: string): Promise<{ projectId: string; projectSlug: string } | null>;
  deleteAssignment(id: string): Promise<void>;
}
