import type { AreaLevel } from "@/core/entities/area";
import { type MasterColumnDef, MASTER_COLUMNS } from "@/core/entities/thematic";

/** Kolom master wilkerstat yang meaningful untuk level tertentu; level tanpa definisi → []. */
export function listMasterColumns(level: AreaLevel): MasterColumnDef[] {
  return (MASTER_COLUMNS[level] ?? []).map((column) => ({ ...column }));
}
