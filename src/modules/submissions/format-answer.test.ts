import { describe, expect, test } from "bun:test";
import { formatAnswer } from "./format-answer";

// F5-E — konsumen jawaban submission (CSV, GeoJSON, review queue, tabel data)
// dulu memaksa String(value); array (dari multiselect) harus digabung "; ",
// nilai skalar lewat apa adanya seperti sebelumnya.
describe("formatAnswer", () => {
  test("array digabung dengan '; '", () => {
    expect(formatAnswer(["listrik", "air", "internet"])).toBe("listrik; air; internet");
  });

  test("array kosong → string kosong", () => {
    expect(formatAnswer([])).toBe("");
  });

  test("string lolos apa adanya", () => {
    expect(formatAnswer("aktif")).toBe("aktif");
  });

  test("angka & boolean di-String()-kan seperti sebelumnya", () => {
    expect(formatAnswer(42)).toBe("42");
    expect(formatAnswer(true)).toBe("true");
  });

  test("null/undefined → string kosong (bukan 'null'/'undefined')", () => {
    expect(formatAnswer(null)).toBe("");
    expect(formatAnswer(undefined)).toBe("");
  });
});
