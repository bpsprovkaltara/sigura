import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const entitiesRoot = resolve(import.meta.dirname, "../../src/core/entities");
const portExport = /export\s+interface\s+\w+(Store|Repository)\b/;

describe("core entities", () => {
  test("tidak mengekspor port Store atau Repository", () => {
    const files = readdirSync(entitiesRoot, { recursive: true, encoding: "utf8" })
      .filter((name) => name.endsWith(".ts") || name.endsWith(".tsx"))
      .map((name) => join(entitiesRoot, name));

    expect(files.length).toBeGreaterThan(0);

    const offenders = files.filter((file) => portExport.test(readFileSync(file, "utf8")));
    expect(offenders.map((file) => relative(entitiesRoot, file))).toEqual([]);
  });
});
