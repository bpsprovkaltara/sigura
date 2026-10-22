import { AppError } from "@/core/errors/app-error";

/** Hasil gagal Server Action: pesan AppError domain dikembalikan apa adanya; error lain tetap dilempar. */
export function actionFailure(error: unknown) {
  if (error instanceof AppError && error.code !== "INTERNAL") return { success: false as const, error: error.message };
  throw error;
}
