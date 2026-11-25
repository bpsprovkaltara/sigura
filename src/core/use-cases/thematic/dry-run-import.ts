import { randomUUID } from "node:crypto";
import type { ThematicDryRunResult, ThematicInferredColumn } from "@/core/entities/thematic";
import { AppError } from "@/core/errors/app-error";
import type { ThematicImportStore, ThematicRepository } from "@/core/repositories/thematic-repository";
import { buildConcatCode, findSeparateCodeColumns } from "./join-code";

/**
 * Langkah 1 wizard: infer kolom, deteksi kandidat join (kode lengkap atau
 * kode segmen). Baris sudah di-parse di infrastructure — core tidak membaca xlsx.
 */
export async function dryRunThematicImport(
  repository: Pick<ThematicRepository, "findVersion" | "listAreaCodes">,
  store: ThematicImportStore,
  input: { versionCode: string; rows: Record<string, unknown>[] },
): Promise<ThematicDryRunResult> {
  if (!input.versionCode) throw new AppError("VALIDATION", "Field 'version' (kode versi) wajib diisi");
  const version = await repository.findVersion(input.versionCode);
  if (!version) throw new AppError("NOT_FOUND", `Versi ${input.versionCode} tidak ditemukan`);

  const rows = input.rows.map((row) => ({ ...row }));
  const areaCodes = new Set(await repository.listAreaCodes({ versionId: version.id }));
  const keys = Object.keys(rows[0] ?? {});
  const columns: ThematicInferredColumn[] = keys.map((key) => {
    const values = rows.map((row) => row[key]).filter((value) => value !== null && value !== "");
    const allNumeric =
      values.length > 0 && values.every((value) => typeof value === "number" || !Number.isNaN(Number(value)));
    const matches = values.filter((value) => areaCodes.has(String(value))).length;
    return {
      key,
      label: key,
      type: allNumeric ? "number" : "string",
      joinMatchRatio: values.length ? matches / values.length : 0,
    };
  });

  let bestJoin = [...columns].sort((left, right) => right.joinMatchRatio - left.joinMatchRatio)[0];

  if ((bestJoin?.joinMatchRatio ?? 0) < 0.8) {
    const segMap = findSeparateCodeColumns(keys);
    if (Object.keys(segMap).length >= 2) {
      const provFallback = areaCodes.size > 0 ? [...areaCodes][0].slice(0, 2) : "";
      const concatCodes = rows.map((row) => buildConcatCode(row, segMap, provFallback));
      const validValues = concatCodes.filter((code): code is string => code !== null);
      const matches = validValues.filter((code) => areaCodes.has(code)).length;
      const ratio = validValues.length ? matches / validValues.length : 0;
      if (ratio > (bestJoin?.joinMatchRatio ?? 0)) {
        const key = "_kode_gabungan";
        rows.forEach((row, index) => {
          row[key] = concatCodes[index];
        });
        const injected: ThematicInferredColumn = {
          key,
          label: "Kode gabungan (auto)",
          type: "string",
          joinMatchRatio: ratio,
        };
        columns.push(injected);
        bestJoin = injected;
      }
    }
  }

  const unmatchedCodes =
    bestJoin && bestJoin.joinMatchRatio > 0
      ? rows.map((row) => String(row[bestJoin.key])).filter((code) => !areaCodes.has(code))
      : [];

  const importId = randomUUID();
  store.save(importId, { versionId: version.id, versionCode: input.versionCode, rows, columns });

  return {
    importId,
    rowCount: rows.length,
    columns,
    suggestedJoinColumn: bestJoin?.joinMatchRatio ? bestJoin.key : null,
    preview: rows.slice(0, 20),
    unmatchedCodes,
  };
}
