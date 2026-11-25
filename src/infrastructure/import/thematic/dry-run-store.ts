import type { ThematicDryRunState } from "@/core/entities/thematic";
import type { ThematicImportStore } from "@/core/repositories/thematic-repository";

const DRY_RUN_TTL_MS = 30 * 60 * 1000;
const SWEEP_MS = 5 * 60 * 1000;

interface StoredState extends ThematicDryRunState {
  createdAt: number;
}

/**
 * shortcut: state dry-run in-memory Map + sweep TTL — asumsi single-process;
 * pindah ke Redis/tabel DB bila proses Next pernah di-replicate.
 */
export function createThematicImportStore(): ThematicImportStore {
  const dryRuns = new Map<string, StoredState>();
  setInterval(() => {
    const cutoff = Date.now() - DRY_RUN_TTL_MS;
    for (const [id, state] of dryRuns) {
      if (state.createdAt < cutoff) dryRuns.delete(id);
    }
  }, SWEEP_MS).unref();

  return {
    save(id, state) {
      dryRuns.set(id, { ...state, createdAt: Date.now() });
    },
    get(id) {
      const stored = dryRuns.get(id);
      if (!stored) return undefined;
      return {
        versionId: stored.versionId,
        versionCode: stored.versionCode,
        rows: stored.rows,
        columns: stored.columns,
      };
    },
    delete(id) {
      dryRuns.delete(id);
    },
  };
}

export const thematicImportStore = createThematicImportStore();
