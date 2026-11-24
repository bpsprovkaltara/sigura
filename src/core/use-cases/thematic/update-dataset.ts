import type { ThematicCommitColumn, ThematicDatasetUpdate } from "@/core/entities/thematic";
import { AppError } from "@/core/errors/app-error";
import type { ThematicDatasetMutationRecord, ThematicRepository } from "@/core/repositories/thematic-repository";

export async function updateThematicDataset(
  repository: Pick<ThematicRepository, "findDatasetMutation" | "updateDataset">,
  input: { id: string; body: ThematicDatasetUpdate },
): Promise<ThematicDatasetMutationRecord> {
  const existing = await repository.findDatasetMutation(input.id);
  if (!existing) throw new AppError("NOT_FOUND", "Dataset tidak ditemukan");

  let columns = existing.columns as unknown as ThematicCommitColumn[];
  if (input.body.columns) {
    const patchByKey = new Map(input.body.columns.map((column) => [column.key, column]));
    columns = columns.map((column) => {
      const patch = patchByKey.get(column.key);
      if (!patch) return column;
      return { ...column, label: patch.label ?? column.label, unit: patch.unit ?? column.unit };
    });
  }

  return repository.updateDataset(existing.id, {
    name: input.body.name ?? existing.name,
    description: input.body.description !== undefined ? input.body.description : existing.description,
    source: input.body.source !== undefined ? input.body.source : existing.source,
    columns,
  });
}
