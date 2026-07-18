/**
 * Format satu nilai jawaban submission jadi string tampilan — dipakai konsumen
 * yang sebelumnya memaksa `String(value)` (CSV, GeoJSON, review queue, tabel
 * data). `multiselect` menghasilkan array; String(array) mencetak "a,b" tanpa
 * pemisah yang jelas, dan array of object -> "[object Object]". Gabungkan
 * dengan "; " supaya terbaca, nilai skalar lain lolos apa adanya lewat String().
 */
export function formatAnswer(value: unknown): string {
  if (Array.isArray(value)) return value.map((v) => String(v)).join("; ");
  return value == null ? "" : String(value);
}
