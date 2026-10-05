import { createHash } from "node:crypto";
import { AppError } from "@/core/errors/app-error";
import { BS_CODE_LENGTH, LEVEL_CODE_LENGTH } from "@/core/entities/wilkerstat/levels";
import type { JsonObject, WilkerstatDataset, WilkerstatPolygonLayer } from "@/core/entities/wilkerstat/types";
import { semesterColumnSuffix, type WilkerstatVersionCode } from "./version-code";

export type MasterDataset = Exclude<WilkerstatDataset, "POLYGON">;
export type MasterRowValues = Record<string, unknown>;

export interface ParsedMasterRow {
  code: string;
  kdkab: string;
  kdkec: string;
  kddesa: string;
  name: string;
  data: JsonObject;
}

export function hashCodeSet(codes: Iterable<string>): string {
  const hash = createHash("sha256");
  for (const code of [...codes].sort()) {
    hash.update(code);
    hash.update("\n");
  }
  return hash.digest("hex");
}

export interface MasterDatasetColumns { code: string; name: string; required: string[]; }
export interface MasterRowContext { code: string; version: WilkerstatVersionCode; warn(kind: string, code: string): void; }
export interface MasterDatasetSpec {
  dataset: MasterDataset;
  slug: string;
  label: string;
  codeLength: number;
  requiredForRelease: boolean;
  columns(version: WilkerstatVersionCode): MasterDatasetColumns;
  validateRow?(row: MasterRowValues, context: MasterRowContext): void;
  summarize?(rows: readonly ParsedMasterRow[]): JsonObject;
}

const HIERARCHY_COLUMNS = ["semester", "kdprov", "kdkab", "kdkec", "kddesa"];
const error = (message: string) => new AppError("VALIDATION", message);
const sumColumn = (rows: readonly ParsedMasterRow[], column: string) => rows.reduce((total, row) => total + Number(row.data[column] ?? 0), 0);
function assertNonNegativeInteger(row: MasterRowValues, column: string, code: string) {
  const value = Number(row[column]);
  if (!Number.isInteger(value) || value < 0) throw error(`Kolom "${column}" pada baris "${code}" harus bilangan bulat non-negatif`);
}
function assertBsTipe(row: MasterRowValues, code: string, expected: string) {
  const tipe = String(row.tipe ?? "").trim().toUpperCase();
  if (tipe !== expected) throw error(`Baris "${code}" bertipe "${tipe}", seharusnya "${expected}" — kemungkinan file tertukar`);
}

const SPECS: Record<MasterDataset, MasterDatasetSpec> = {
  MFD: {
    dataset: "MFD", slug: "mfd", label: "Master File Desa", codeLength: LEVEL_CODE_LENGTH.DESA, requiredForRelease: true,
    columns: () => ({ code: "iddesa", name: "nmdesa", required: [...HIERARCHY_COLUMNS, "iddesa", "nmprov", "nmkab", "nmkec", "nmdesa", "latitude", "longitude", "jml_subsls", "jml_sls", "jml_nonsls", "jml_bs"] }),
    validateRow(row, { code, warn }) {
      for (const column of ["jml_subsls", "jml_sls", "jml_nonsls", "jml_bs"]) assertNonNegativeInteger(row, column, code);
      const latitude = Number(row.latitude); const longitude = Number(row.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return warn("koordinatTidakValid", code);
      if (latitude === 0 && longitude === 0) return warn("desaTanpaKoordinat", code);
      if (latitude < 0.5 || latitude > 5 || longitude < 114 || longitude > 120) throw error(`Koordinat desa "${code}" (${latitude}, ${longitude}) di luar wilayah Kalimantan Utara`);
    },
    summarize: rows => ({ declared: { subsls: sumColumn(rows, "jml_subsls"), sls: sumColumn(rows, "jml_sls"), nonsls: sumColumn(rows, "jml_nonsls"), bs: sumColumn(rows, "jml_bs") } }),
  },
  MSUBSLS: {
    dataset: "MSUBSLS", slug: "msubsls", label: "Master Sub SLS", codeLength: LEVEL_CODE_LENGTH.SUB_SLS, requiredForRelease: true,
    columns: () => ({ code: "idsubsls", name: "nmsls", required: [...HIERARCHY_COLUMNS, "idsubsls", "nmsls", "jenis", "nmprov", "nmkab", "nmkec", "nmdesa", "kdsls", "kdsubsls"] }),
    validateRow(row, { code }) { const jenis = String(row.jenis ?? "").trim().toUpperCase(); if (jenis !== "SLS" && jenis !== "NONSLS") throw error(`Kolom "jenis" pada baris "${code}" harus SLS atau NONSLS`); },
    summarize: rows => { const sls = new Set(rows.map(row => row.code.slice(0, LEVEL_CODE_LENGTH.SLS))); const desa = new Set(rows.map(row => row.kddesa)); return { distinctSls: sls.size, distinctDesa: desa.size, desaCodeSetHash: hashCodeSet(desa), slsCodeSetHash: hashCodeSet(sls) }; },
  },
  MBS_BS2020: { dataset: "MBS_BS2020", slug: "mbs-bs2020", label: "Master BS 2020", codeLength: BS_CODE_LENGTH, requiredForRelease: true, columns: () => ({ code: "idbs", name: "kdbs", required: [...HIERARCHY_COLUMNS, "idbs", "tipe", "kdbs"] }), validateRow: (row, { code }) => assertBsTipe(row, code, "BS2020") },
  MBS_BS2010: { dataset: "MBS_BS2010", slug: "mbs-bs2010", label: "Master BS 2010", codeLength: BS_CODE_LENGTH, requiredForRelease: false, columns: () => ({ code: "idbs", name: "kdbs", required: [...HIERARCHY_COLUMNS, "idbs", "tipe", "kdbs"] }), validateRow: (row, { code }) => assertBsTipe(row, code, "BS2010") },
  HIRARKI_SLS: {
    dataset: "HIRARKI_SLS", slug: "hirarki-sls", label: "Hirarki Sub SLS", codeLength: LEVEL_CODE_LENGTH.SUB_SLS, requiredForRelease: false,
    columns: version => { const suffix = semesterColumnSuffix(version); return { code: `idsubsls_${suffix}`, name: `nmsls_${suffix}`, required: ["semester", `idsubsls_${suffix}`, `nmsls_${suffix}`, "id_perub", "ket_perub"] }; },
    summarize: rows => { const perubahan: Record<string, number> = {}; for (const row of rows) { const ket = String(row.data.ket_perub ?? "-").trim() || "-"; perubahan[ket] = (perubahan[ket] ?? 0) + 1; } return { perubahan }; },
  },
};

export const MASTER_DATASETS = Object.values(SPECS);
export const masterSpec = (dataset: MasterDataset) => SPECS[dataset];
export function resolveMasterDataset(raw: string): MasterDatasetSpec {
  const value = String(raw ?? "").trim().toLowerCase();
  const spec = MASTER_DATASETS.find(candidate => candidate.slug === value || candidate.dataset.toLowerCase() === value);
  if (!spec) throw error(`Dataset master "${raw}" tidak dikenal — pilihan: ${MASTER_DATASETS.map(item => item.slug).join(", ")}`);
  return spec;
}
export const hierarchyPreviousColumn = (previous: WilkerstatVersionCode) => `idsubsls_${semesterColumnSuffix(previous)}`;

export interface PolygonLayerSpec { layer: WilkerstatPolygonLayer; field: string; label: string; codeProperty: string; master: MasterDataset; codeLength: number; required: boolean; }
export const POLYGON_LAYERS: PolygonLayerSpec[] = [
  { layer: "SUB_SLS", field: "subSls", label: "Polygon Sub SLS", codeProperty: "idsubsls", master: "MSUBSLS", codeLength: LEVEL_CODE_LENGTH.SUB_SLS, required: true },
  { layer: "BS_2020", field: "bs2020", label: "Polygon BS 2020", codeProperty: "idbs", master: "MBS_BS2020", codeLength: BS_CODE_LENGTH, required: true },
  { layer: "BS_2010", field: "bs2010", label: "Polygon BS 2010", codeProperty: "idbs", master: "MBS_BS2010", codeLength: BS_CODE_LENGTH, required: false },
];
