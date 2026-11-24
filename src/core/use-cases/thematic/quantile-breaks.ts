import { AppError } from "@/core/errors/app-error";

/**
 * Quantile breaks 5 kelas `[min, p20, p40, p60, p80, max]` di atas nilai yang sudah
 * terkumpul per areaCode — rumus yang sama dengan Nest `ThematicService.quantileBreaks`.
 * Tanpa nilai numerik → 400, bukan breaks kosong.
 */
export function quantileBreaks(values: Record<string, number>): { values: Record<string, number>; breaks: number[] } {
  const sorted = Object.values(values).sort((a, b) => a - b);
  if (sorted.length === 0) {
    throw new AppError("VALIDATION", "Tidak ada nilai numerik untuk kolom ini");
  }
  const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  const breaks = [sorted[0], q(0.2), q(0.4), q(0.6), q(0.8), sorted[sorted.length - 1]];
  return { values, breaks };
}
