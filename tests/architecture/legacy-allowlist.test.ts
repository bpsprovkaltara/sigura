import { describe, expect, test } from "bun:test";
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

  test("semua allowlist kosong dan setiap *_MAX terkunci di 0", () => {
    const entries = Object.entries(allowlist).filter(([name]) => name.endsWith("_ALLOWLIST") || name.endsWith("_MAX"));
    expect(entries.length).toBeGreaterThanOrEqual(6);
    for (const [name, value] of entries) {
      expect(value, name).toEqual(name.endsWith("_MAX") ? 0 : []);
    }
  });
});
