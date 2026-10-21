"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentActorOrNull } from "@/application/composition/auth";
import { submissions } from "@/application/composition/submissions";
import { REVIEW_DECISIONS } from "@/core/entities/submission";
import { AppError } from "@/core/errors/app-error";

// Server Action adalah endpoint POST publik: argumen tidak dijamin tipe TS.
const reviewInput = z.object({
  submissionId: z.string().min(1).max(64),
  decision: z.enum(REVIEW_DECISIONS),
  note: z.string().max(2000).optional(),
});

export async function reviewSubmission(
  submissionId: string,
  decision: "APPROVED" | "REJECTED" | "REVISION",
  note?: string
) {
  const parsed = reviewInput.safeParse({ submissionId, decision, note });
  if (!parsed.success) return { success: false as const, error: "Input tidak valid" };
  try {
    const { projectSlug } = await submissions().review(await currentActorOrNull(), parsed.data);
    revalidatePath(`/kegiatan/${projectSlug}/review`);
    return { success: true as const };
  } catch (error) {
    if (error instanceof AppError && error.code !== "INTERNAL") return { success: false as const, error: error.message };
    throw error;
  }
}
