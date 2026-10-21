import { describe, expect, test } from "vitest";
import * as allowlist from "../../eslint.legacy-allowlist.mjs";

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

  test("PRISMA_LEGACY_ALLOWLIST kosong dan terkunci di 0", () => {
    expect(allowlist.PRISMA_LEGACY_MAX).toBe(0);
    expect(allowlist.PRISMA_LEGACY_ALLOWLIST).toEqual([]);
  });

  test("SIZE_ALLOWLIST kosong dan terkunci di 0", () => {
    expect(allowlist.SIZE_MAX).toBe(0);
    expect(allowlist.SIZE_ALLOWLIST).toEqual([]);
  });
});
