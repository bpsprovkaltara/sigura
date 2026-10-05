import { AppError } from "@/core/errors/app-error";

export interface GisActor {
  id: string;
  role: "ADMIN" | "SUPERVISOR" | "ENUMERATOR";
}

export function requireGisRead<T extends GisActor>(actor: T): T {
  return actor;
}

export function requireGisAdmin<T extends GisActor>(actor: T): T {
  if (actor.role !== "ADMIN") {
    throw new AppError("FORBIDDEN", "Operasi ini membutuhkan ADMIN");
  }
  return actor;
}
