import { describe, expect, test } from "bun:test";
import { AppError } from "@/core/errors/app-error";
import { hashCodeSet, masterSpec, POLYGON_LAYERS, resolveMasterDataset } from "./datasets";
import { parseVersionCode } from "./version-code";

describe("Wilkerstat dataset definitions", () => {
  test("maps public slugs and enum names to the same master dataset", () => {
    expect(resolveMasterDataset("mbs-bs2020").dataset).toBe("MBS_BS2020");
    expect(resolveMasterDataset("MBS_BS2010").dataset).toBe("MBS_BS2010");
    expect(() => resolveMasterDataset("mbs-bs2030")).toThrow(AppError);
  });

  test("keeps code-set hashes independent of input order", () => {
    expect(hashCodeSet(["b", "a"])).toBe(hashCodeSet(["a", "b"]));
    expect(hashCodeSet(["a", "b"])).not.toBe(hashCodeSet(["a", "c"]));
  });

  test("defines the versioned hierarchy columns and required polygon layers", () => {
    expect(masterSpec("HIRARKI_SLS").columns(parseVersionCode("2025.2")).code).toBe("idsubsls_25_2");
    expect(POLYGON_LAYERS.map((layer) => [layer.layer, layer.required])).toEqual([
      ["SUB_SLS", true],
      ["BS_2020", true],
      ["BS_2010", false],
    ]);
  });
});
