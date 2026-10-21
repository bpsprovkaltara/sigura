import type { SubmissionRow } from "@/core/entities/submission";
import { formatAnswer } from "./format-answer";

const META_COLUMNS = ["id", "form", "version", "status", "createdAt", "latitude", "longitude", "areaCode"] as const;

/** Satu sumber kebenaran key meta — dipakai juga sebagai daftar key terlarang saat publish form (lihat modules/forms/schema.ts). */
export const RESERVED_FIELD_KEYS = META_COLUMNS;

/** Key jawaban yang menabrak kolom meta di-emit sebagai <key>_jawaban — meta menang,
 *  jawaban tetap selamat, properties tetap datar (panel detail peta & QGIS bergantung itu). */
function exportKey(key: string): string {
  return (RESERVED_FIELD_KEYS as readonly string[]).includes(key) ? `${key}_jawaban` : key;
}

function csvEscape(value: unknown): string {
  let s = value == null ? "" : String(value);
  // Jawaban submission publik tidak dipercaya — cegah formula injection
  // (=, +, -, @) saat CSV dibuka di Excel/Sheets.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Flatten JSONB `data` ke CSV — kolom jawaban = union semua key dari seluruh baris. */
export function submissionsToCsv(rows: SubmissionRow[]): string {
  const dataKeys = new Set<string>();
  for (const r of rows) {
    for (const key of Object.keys(r.data)) {
      if (!key.startsWith("_")) dataKeys.add(key);
    }
  }
  const columns = [...META_COLUMNS, ...[...dataKeys].map(exportKey)];

  const lines = [columns.join(",")];
  for (const r of rows) {
    const meta = [
      r.id,
      r.formName,
      r.formVersion,
      r.status,
      r.createdAt.toISOString(),
      r.latitude ?? "",
      r.longitude ?? "",
      r.areaCode ?? "",
    ];
    const answers = [...dataKeys].map((k) => formatAnswer(r.data[k]));
    lines.push([...meta, ...answers].map(csvEscape).join(","));
  }
  return lines.join("\n");
}

/** GeoJSON FeatureCollection — hanya baris dengan koordinat. */
export function submissionsToGeoJson(rows: SubmissionRow[]) {
  return {
    type: "FeatureCollection" as const,
    features: rows
      .filter((r) => r.latitude != null && r.longitude != null)
      .map((r) => ({
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: [r.longitude, r.latitude] },
        properties: {
          id: r.id,
          form: r.formName,
          version: r.formVersion,
          status: r.status,
          createdAt: r.createdAt.toISOString(),
          areaCode: r.areaCode,
          ...Object.fromEntries(
            Object.entries(r.data)
              .filter(([k]) => !k.startsWith("_"))
              .map(([k, v]) => [exportKey(k), formatAnswer(v)])
          ),
        },
      })),
  };
}
