"use server";

import { revalidatePath } from "next/cache";
import { currentActor, type Actor } from "@/application/composition/auth";
import { projects } from "@/application/composition/projects";
import { AppError } from "@/core/errors/app-error";
import { requireProjectAdmin } from "@/core/services/project-access";
import { createProjectSchema, type CreateProjectInput } from "./schema";

const DENIED = { success: false as const, error: "Tidak diizinkan" };

async function projectAdmin(): Promise<Actor | null> {
  try {
    return requireProjectAdmin(await currentActor());
  } catch (error) {
    if (error instanceof AppError && (error.code === "UNAUTHORIZED" || error.code === "FORBIDDEN")) return null;
    throw error;
  }
}

export async function createProject(input: CreateProjectInput) {
  const actor = await projectAdmin();
  if (!actor) return DENIED;

  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }

  try {
    const project = await projects().create(actor, parsed.data);
    revalidatePath("/kegiatan");
    return { success: true as const, project };
  } catch (error) {
    if (error instanceof AppError && error.code === "CONFLICT") return { success: false as const, error: error.message };
    throw error;
  }
}
