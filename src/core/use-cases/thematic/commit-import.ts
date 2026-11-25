import { AREA_LEVELS, type AreaLevel } from "@/core/entities/area";
import type { ThematicCommitMapping, ThematicCommitResult } from "@/core/entities/thematic";
import { AppError } from "@/core/errors/app-error";
import type { ThematicImportStore, ThematicRepository } from "@/core/repositories/thematic-repository";

/**
 * Langkah 2 wizard: mapping final → insert dataset baru, atau upsert ke dataset existing (append).
 */
export async function commitThematicImport(
  repository: Pick<
    ThematicRepository,
    "listAreaCodes" | "findDatasetMutation" | "listRowData" | "createDatasetWithRows" | "replaceRows"
  >,
  store: ThematicImportStore,
  input: { importId: string; mapping: ThematicCommitMapping; createdById: string },
): Promise<ThematicCommitResult> {
  const state = store.get(input.importId);
  if (!state) {
    throw new AppError("NOT_FOUND", "Import tidak ditemukan atau kedaluwarsa — ulangi upload");
  }
  if (!AREA_LEVELS.includes(input.mapping.level as AreaLevel)) {
    throw new AppError("VALIDATION", `Level tidak valid: ${input.mapping.level}`);
  }
  const level = input.mapping.level as AreaLevel;
  const mode = input.mapping.mode ?? "new";

  let targetId: string | null = null;
  if (mode === "append") {
    if (!input.mapping.targetDatasetId) {
      throw new AppError("VALIDATION", "targetDatasetId wajib diisi untuk mode append");
    }
    const existing = await repository.findDatasetMutation(input.mapping.targetDatasetId);
    if (!existing) throw new AppError("NOT_FOUND", "Dataset target tidak ditemukan");
    if (existing.versionId !== state.versionId) {
      throw new AppError("VALIDATION", "Dataset target memakai versi wilkerstat berbeda");
    }
    if (existing.level !== level) {
      throw new AppError("VALIDATION", "Dataset target memakai level berbeda");
    }
    const targetKeys = new Set(
      (existing.columns as { key: string }[]).map((column) => column.key),
    );
    const invalid = input.mapping.columns.filter((column) => !targetKeys.has(column.key));
    if (invalid.length > 0) {
      throw new AppError(
        "VALIDATION",
        `Kolom tidak ada pada dataset target: ${invalid.map((column) => column.key).join(", ")}`,
      );
    }
    targetId = existing.id;
  }

  const areaCodes = new Set(await repository.listAreaCodes({ versionId: state.versionId, level }));
  const matched = new Map<string, Record<string, unknown>>();
  const unmatchedCodes: string[] = [];
  const duplicateCodes: string[] = [];
  for (const row of state.rows) {
    const areaCode = String(row[input.mapping.joinColumn]);
    if (!areaCodes.has(areaCode)) {
      unmatchedCodes.push(areaCode);
      continue;
    }
    if (matched.has(areaCode)) duplicateCodes.push(areaCode);
    const data: Record<string, unknown> = {};
    for (const column of input.mapping.columns) {
      const raw = row[column.key];
      data[column.key] = column.type === "number" && raw !== null && raw !== "" ? Number(raw) : raw;
    }
    matched.set(areaCode, data);
  }
  if (matched.size === 0) {
    throw new AppError("VALIDATION", "Tidak ada baris yang cocok dengan Area pada level/versi terpilih");
  }

  if (mode === "append" && targetId) {
    const existingRows = await repository.listRowData(targetId, [...matched.keys()]);
    const existingByCode = new Map(
      existingRows.map((row) => [row.areaCode, row.data as Record<string, unknown>]),
    );
    await repository.replaceRows({
      datasetId: targetId,
      rows: [...matched.entries()].map(([areaCode, data]) => ({
        areaCode,
        data: { ...(existingByCode.get(areaCode) ?? {}), ...data },
      })),
    });
    store.delete(input.importId);
    return { datasetId: targetId, rowCount: matched.size, unmatchedCodes, duplicateCodes, mode: "append" };
  }

  const dataset = await repository.createDatasetWithRows({
    name: input.mapping.name,
    description: input.mapping.description ?? null,
    source: input.mapping.source ?? null,
    versionId: state.versionId,
    level,
    columns: input.mapping.columns,
    createdById: input.createdById,
    rows: [...matched.entries()].map(([areaCode, data]) => ({ areaCode, data })),
  });
  store.delete(input.importId);
  return { datasetId: dataset.id, rowCount: matched.size, unmatchedCodes, duplicateCodes, mode: "new" };
}
