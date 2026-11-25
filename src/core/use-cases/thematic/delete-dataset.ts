import { AppError } from "@/core/errors/app-error";
import type { ThematicRepository } from "@/core/repositories/thematic-repository";

export async function deleteThematicDataset(
  repository: Pick<ThematicRepository, "findDatasetMutation" | "deleteDataset">,
  id: string,
): Promise<{ ok: true }> {
  const existing = await repository.findDatasetMutation(id);
  if (!existing) throw new AppError("NOT_FOUND", "Dataset tidak ditemukan");
  await repository.deleteDataset(existing.id);
  return { ok: true };
}
