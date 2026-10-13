import { describe, expect, test } from "vitest";
import * as allowlist from "../../eslint.legacy-allowlist.mjs";

const PRISMA_LEGACY_REQUIRED = [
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
] as const;

describe("legacy architecture allowlist", () => {
  for (const [name, value] of Object.entries(allowlist)) {
    if (!name.endsWith("_ALLOWLIST")) continue;

    const maxName = name.replace("_ALLOWLIST", "_MAX") as keyof typeof allowlist;
    const max = allowlist[maxName];

    test(`${name} tidak melebihi baseline`, () => {
      expect(Array.isArray(value)).toBe(true);
      expect((value as string[]).length).toBeLessThanOrEqual(max as number);
    });
  }

  test("PRISMA_LEGACY_ALLOWLIST length matches MAX and contains the 11 product importers", () => {
    expect(allowlist.PRISMA_LEGACY_MAX).toBe(11);
    expect(allowlist.PRISMA_LEGACY_ALLOWLIST).toHaveLength(allowlist.PRISMA_LEGACY_MAX);
    for (const path of PRISMA_LEGACY_REQUIRED) {
      expect(allowlist.PRISMA_LEGACY_ALLOWLIST).toContain(path);
    }
  });
});
