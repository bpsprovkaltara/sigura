import { Prisma } from "@prisma/client";
import { AppError } from "@/core/errors/app-error";

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/**
 * Jalankan write; pelanggaran constraint unik (cek-lalu-tulis yang kalah balapan) menjadi
 * CONFLICT dengan pesan domain, bukan error Prisma mentah (500).
 */
export async function conflictOnUnique<T>(write: () => Promise<T>, message: string): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError("CONFLICT", message);
    throw error;
  }
}
