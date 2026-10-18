import { getServerSession } from "next-auth/next";
import { AppError } from "@/core/errors/app-error";
import { authOptions } from "@/lib/auth";

const INTERNAL_ROLES = ["ADMIN", "SUPERVISOR", "ENUMERATOR"] as const;

export type InternalRole = (typeof INTERNAL_ROLES)[number];

export interface InternalActor {
  id: string;
  role: InternalRole;
}

function isInternalRole(role: unknown): role is InternalRole {
  return typeof role === "string" && INTERNAL_ROLES.includes(role as InternalRole);
}

export async function requireInternalUser(): Promise<InternalActor> {
  const session = await getServerSession(authOptions);
  const id = session?.user?.id;
  const role = session?.user?.role;

  if (typeof id !== "string" || id.trim().length === 0 || !isInternalRole(role)) {
    throw new AppError("UNAUTHORIZED", "Session internal tidak valid");
  }

  return { id, role };
}
