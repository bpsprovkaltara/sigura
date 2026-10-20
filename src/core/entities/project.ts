export const PROJECT_STATUSES = ["DRAFT", "ACTIVE", "CLOSED", "ARCHIVED"] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export interface Project {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: ProjectStatus;
  periodStart: Date | null;
  periodEnd: Date | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectSummary extends Project {
  _count: { forms: number; submissions: number };
  createdBy: { name: string };
}

export interface ProjectFormSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  _count: { versions: number };
}

export interface ProjectDetail extends Project {
  forms: ProjectFormSummary[];
  _count: { submissions: number };
}
