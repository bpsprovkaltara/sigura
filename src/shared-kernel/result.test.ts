import { describe, expect, test } from "vitest";
import { err, ok } from "./result";

describe("result", () => {
  test("membentuk hasil sukses tanpa error", () => {
    expect(ok({ id: "area-1" })).toEqual({ ok: true, value: { id: "area-1" } });
  });

  test("membentuk hasil gagal tanpa value", () => {
    expect(err("NOT_FOUND")).toEqual({ ok: false, error: "NOT_FOUND" });
  });
});
