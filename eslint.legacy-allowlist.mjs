/**
 * Pengecualian sementara untuk pagar arsitektur.
 *
 * Setiap daftar hanya boleh menyusut. `*_MAX` dibekukan pada baseline awal
 * sehingga penambahan pengecualian baru membuat lint dan test gagal.
 */
export function escapeGlob(path) {
  return path.replace(/[()[\]{}!*?+@]/g, "\\$&");
}

export const LAYER_ALLOWLIST = [];
export const LAYER_MAX = 0;

export const SIZE_ALLOWLIST = ["src/components/thematic-map/ThematicMap.tsx"];
export const SIZE_MAX = 1;

export const PRISMA_LEGACY_ALLOWLIST = [];
export const PRISMA_LEGACY_MAX = 0;
