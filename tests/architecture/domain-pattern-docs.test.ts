import { describe, expect, test } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const developmentDoc = resolve(import.meta.dirname, "../../docs/development.md");
const architectureDoc = resolve(import.meta.dirname, "../../docs/architecture.md");
const listDatasets = resolve(import.meta.dirname, "../../src/core/use-cases/thematic/list-datasets.ts");

const absenCoreThematic = ["tidak ada core thematic", "belum ada core thematic"];

function menyangkalCoreThematic(teks: string): string[] {
  const normal = teks.toLowerCase();
  return absenCoreThematic.filter((frasa) => normal.includes(frasa));
}

describe("dokumen pola domain thematic", () => {
  test.skipIf(!existsSync(listDatasets))("development.md dan architecture.md tidak menyangkal core thematic", () => {
    const development = readFileSync(developmentDoc, "utf8");
    const architecture = readFileSync(architectureDoc, "utf8");

    expect(menyangkalCoreThematic(development)).toEqual([]);
    expect(menyangkalCoreThematic(architecture)).toEqual([]);
  });

  test.skipIf(!existsSync(listDatasets))("architecture.md menyebut use case listDatasets", () => {
    const architecture = readFileSync(architectureDoc, "utf8");
    expect(architecture).toContain("src/core/use-cases/thematic/list-datasets");
  });

  test.skipIf(!existsSync(listDatasets))("development.md menunjuk pola per domain", () => {
    const development = readFileSync(developmentDoc, "utf8");
    expect(development).toContain("architecture.md#pola-per-domain");
  });
});
