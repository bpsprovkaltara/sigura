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

export const PRISMA_LEGACY_ALLOWLIST = [
  "src/modules/forms/actions.ts",
  "src/modules/forms/queries.ts",
  "src/modules/projects/actions.ts",
  "src/modules/projects/queries.ts",
  "src/modules/submissions/actions.ts",
  "src/modules/submissions/queries.ts",
  "src/modules/submissions/submit.ts",
  "src/app/(field)/lapangan/[projectSlug]/[formSlug]/page.tsx",
  "src/app/api/kegiatan/[slug]/export/route.ts",
  "src/app/api/search/route.ts",
  "src/app/api/users/register/route.ts",
];
export const PRISMA_LEGACY_MAX = 11;
