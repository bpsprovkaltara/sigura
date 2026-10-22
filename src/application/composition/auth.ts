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
