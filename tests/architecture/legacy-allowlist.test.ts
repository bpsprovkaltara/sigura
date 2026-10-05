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
});
