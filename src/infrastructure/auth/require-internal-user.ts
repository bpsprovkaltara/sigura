import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth/next";
import { AppError } from "@/core/errors/app-error";
import { isInternalRole, type Actor } from "@/core/entities/actor";

/** `authOptions` disuntikkan composition: infrastruktur tidak mengimpor konfigurasi NextAuth (yang memakai composition). */
export async function requireInternalUser(authOptions: NextAuthOptions): Promise<Actor> {
  const session = await getServerSession(authOptions);
  const id = session?.user?.id;
  const role = session?.user?.role;

  if (typeof id !== "string" || id.trim().length === 0 || !isInternalRole(role)) {
    throw new AppError("UNAUTHORIZED", "Session internal tidak valid");
  }

  return { id, role };
}
