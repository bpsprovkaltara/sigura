import type { Actor } from "@/core/entities/actor";
import { AppError } from "@/core/errors/app-error";
import { requireInternalUser } from "@/infrastructure/auth/require-internal-user";

export type { Actor } from "@/core/entities/actor";
export { requireInternalUser as currentActor };

/** Actor session, atau null bila tidak ada session internal yang valid. */
export async function currentActorOrNull(): Promise<Actor | null> {
  try {
    return await requireInternalUser();
  } catch (error) {
    if (error instanceof AppError && error.code === "UNAUTHORIZED") return null;
    throw error;
  }
}
