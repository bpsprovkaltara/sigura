/**
 * Nilai numerik dari sel JSON/attrs: null, undefined, dan "" dibuang; selain itu
 * angka dipakai apa adanya dan tipe lain dikonversi lewat `Number` (NaN → null).
 * Identik dengan aturan koersi `choropleth`/`masterChoropleth` di Nest.
 */
export function toNumericValue(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isNaN(n) ? null : n;
}

/** Nilai kategorik dari sel JSON/attrs: null, undefined, dan "" dibuang; selain itu `String(raw)`. */
export function toCategoryValue(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === "") return null;
  return String(raw);
}
