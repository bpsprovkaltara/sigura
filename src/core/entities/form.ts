import type { ProjectStatus } from "@/core/entities/project";

/** Kolom JSON (geoConfig, modes, schema, ...) dibaca pemanggil lewat cast eksplisit. */
export interface Form {
  id: string;
  projectId: string;
  name: string;
  slug: string;
  description: string | null;
  geoConfig: unknown;
  modes: unknown;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** FormVersion immutable: tidak pernah diedit atau dihapus setelah publish. */
export interface FormVersion {
  id: string;
  formId: string;
  version: number;
  schema: unknown;
  uiSchema: unknown;
  builderConfig: unknown;
  publishedAt: Date;
  publishedById: string;
}

export interface Assignment {
  id: string;
  userId: string;
  formId: string;
  areaCode: string;
  createdAt: Date;
}

export interface UserRef {
  id: string;
  name: string;
  email: string;
}

/** Form aktif + FormVersion terbaru (0 atau 1 elemen). */
export interface PublishedForm extends Form {
  project: { id: string; name: string; slug: string; status: ProjectStatus };
  versions: FormVersion[];
}

export interface FormWithAssignments extends Form {
  project: { id: string; name: string; slug: string };
  assignments: (Assignment & { user: UserRef })[];
}

export interface UserAssignment extends Assignment {
  form: Form & { project: { name: string; slug: string; status: ProjectStatus } };
}

export interface AssignedForm {
  form: UserAssignment["form"];
  areaCodes: string[];
}

/** FormVersion yang dipin envelope submit, bersama form dan kegiatan asalnya. */
export interface SubmissionFormVersion {
  id: string;
  schema: unknown;
  uiSchema: unknown;
  form: {
    id: string;
    slug: string;
    isActive: boolean;
    modes: unknown;
    geoConfig: unknown;
    project: { id: string; slug: string; status: ProjectStatus };
  };
}
