import type { AreaLevel } from "@/core/entities/area";

export type MasterColumnKind = "numeric" | "categorical";

export interface ThematicInferredColumn {
  key: string;
  label: string;
  type: "number" | "string";
  joinMatchRatio: number;
}

export interface ThematicCommitColumn {
  key: string;
  label: string;
  type: "number" | "string";
  unit?: string;
}

export interface ThematicDryRunState {
  versionId: string;
  versionCode: string;
  rows: Record<string, unknown>[];
  columns: ThematicInferredColumn[];
}

export interface ThematicDryRunResult {
  importId: string;
  rowCount: number;
  columns: ThematicInferredColumn[];
  suggestedJoinColumn: string | null;
  preview: Record<string, unknown>[];
  unmatchedCodes: string[];
}

export interface ThematicCommitMapping {
  name: string;
  joinColumn: string;
  level: string;
  columns: ThematicCommitColumn[];
  description?: string;
  source?: string;
  mode?: "new" | "append";
  targetDatasetId?: string;
}

export interface ThematicCommitResult {
  datasetId: string;
  rowCount: number;
  unmatchedCodes: string[];
  duplicateCodes: string[];
  mode: "new" | "append";
}

export interface ThematicDatasetUpdate {
  name?: string;
  description?: string | null;
  source?: string | null;
  columns?: { key: string; label?: string; unit?: string }[];
}

export interface MasterColumnDef {
  key: string;
  label: string;
  kind: MasterColumnKind;
}

/** Satu baris sheet template: kode + nama wilayah terisi dari master, kolom indikator kosong. */
export interface ThematicTemplateRow {
  kode: string;
  nama_wilayah: string;
  indikator_1: null;
}

/**
 * Atribut master wilkerstat (Area.attrs) yang meaningful untuk dijadikan peta
 * tematik dasar. Cermin `MASTER_COLUMNS` di Nest `ThematicService` selama
 * keduanya hidup berdampingan; uji paritas integrasi menjaga isinya sama.
 */
export const MASTER_COLUMNS: Readonly<Partial<Record<AreaLevel, readonly MasterColumnDef[]>>> = {
  DESA: [
    { key: "klas", label: "Klasifikasi", kind: "categorical" },
    { key: "status_desa", label: "Status Desa", kind: "categorical" },
    { key: "status_pem", label: "Status Pemerintahan", kind: "categorical" },
  ],
  SLS: [
    { key: "muatan", label: "Muatan", kind: "numeric" },
    { key: "luas", label: "Luas", kind: "numeric" },
    { key: "kk", label: "Jumlah KK", kind: "numeric" },
    { key: "jumlah_kk", label: "Jumlah KK (msls)", kind: "numeric" },
    { key: "bstt", label: "BSTT", kind: "numeric" },
    { key: "jenis", label: "Jenis SLS", kind: "categorical" },
    { key: "dominan", label: "Dominan", kind: "categorical" },
  ],
  SUB_SLS: [
    { key: "muatan", label: "Muatan", kind: "numeric" },
    { key: "luas", label: "Luas", kind: "numeric" },
    { key: "kk", label: "Jumlah KK", kind: "numeric" },
  ],
};
