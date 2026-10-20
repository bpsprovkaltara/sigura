"use server";

import { revalidatePath } from "next/cache";
import { currentActorOrNull } from "@/application/composition/auth";
import { submissions } from "@/application/composition/submissions";
import { AppError } from "@/core/errors/app-error";

export async function reviewSubmission(
  submissionId: string,
  decision: "APPROVED" | "REJECTED" | "REVISION",
  note?: string
) {
  try {
    const { projectSlug } = await submissions().review(await currentActorOrNull(), { submissionId, decision, note });
    revalidatePath(`/kegiatan/${projectSlug}/review`);
    return { success: true as const };
  } catch (error) {
    if (error instanceof AppError && error.code !== "INTERNAL") return { success: false as const, error: error.message };
    throw error;
  }
}
