import type { Actor } from "@/core/entities/actor";
import { AppError } from "@/core/errors/app-error";
import { requireInternalUser } from "@/infrastructure/auth/require-internal-user";
import { authOptions } from "@/lib/auth";

export type { Actor } from "@/core/entities/actor";

/** Actor session internal; UNAUTHORIZED bila session tidak valid. */
export const currentActor = (): Promise<Actor> => requireInternalUser(authOptions);

/** Actor session, atau null bila tidak ada session internal yang valid. */
export async function currentActorOrNull(): Promise<Actor | null> {
  try {
    return await currentActor();
  } catch (error) {
    if (error instanceof AppError && error.code === "UNAUTHORIZED") return null;
    throw error;
  }
}

/**
 * Guard session untuk route handler GIS (menggantikan JwtGuard Nest): user internal
 * yang login, melempar AppError UNAUTHORIZED yang dipetakan `withErrorMapping` ke 401.
 *
 * Secret kosong ditolak eksplisit sebelum session dibaca — tidak ada fallback "allow";
 * resolusi secret mengikuti next-auth (NEXTAUTH_SECRET, lalu AUTH_SECRET saat tidak diset).
 */
export async function requireGisSession(): Promise<Actor> {
  const secret = process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET;
  if (!secret?.trim()) {
    throw new AppError("UNAUTHORIZED", "Session internal tidak valid");
  }
  return currentActor();
}
