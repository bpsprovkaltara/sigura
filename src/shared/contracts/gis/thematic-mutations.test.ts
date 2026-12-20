import { describe, expect, it } from "bun:test";
import { fail } from "../../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";
import { parseThematicCommitBody, parseThematicImportId, parseThematicUpdateBody } from "./thematic-mutations";

describe("parseThematicCommitBody", () => {
  it("membaca mapping Nest CommitThematicDto", () => {
    expect(
      parseThematicCommitBody({
        name: "Penduduk",
        joinColumn: "kode",
        level: "DESA",
        columns: [{ key: "jumlah", label: "Jumlah", type: "number", unit: "jiwa" }],
        mode: "append",
        targetDatasetId: "dataset-1",
      }),
    ).toEqual({
      name: "Penduduk",
      joinColumn: "kode",
      level: "DESA",
      columns: [{ key: "jumlah", label: "Jumlah", type: "number", unit: "jiwa" }],
      mode: "append",
      targetDatasetId: "dataset-1",
    });
  });

  it("menolak columns yang bukan array dan type asing", () => {
    expect(() => parseThematicCommitBody({ name: "A", joinColumn: "kode", level: "DESA" })).toThrow(AppError);
    expect(() =>
      parseThematicCommitBody({
        name: "A",
        joinColumn: "kode",
        level: "DESA",
        columns: [{ key: "x", label: "X", type: "boolean" }],
      }),
    ).toThrow(/number atau string/);
  });
});

describe("parseThematicUpdateBody", () => {
  it("semua field opsional", () => {
    expect(parseThematicUpdateBody({})).toEqual({});
    expect(parseThematicUpdateBody({ name: "Baru", columns: [{ key: "jumlah", label: "Jml" }] })).toEqual({
      name: "Baru",
      columns: [{ key: "jumlah", label: "Jml" }],
    });
  });

  it("null pada description/source mengosongkan field seperti Nest IsOptional", () => {
    expect(parseThematicUpdateBody({ description: null, source: null })).toEqual({
      description: null,
      source: null,
    });
  });
});

describe("parseThematicImportId", () => {
  it("id kosong atau terlalu panjang → NOT_FOUND kedaluwarsa", () => {
    for (const id of [undefined, "", "x".repeat(101)]) {
      try {
        parseThematicImportId(id);
      } catch (error) {
        expect(error).toMatchObject({
          code: "NOT_FOUND",
          message: "Import tidak ditemukan atau kedaluwarsa — ulangi upload",
        });
        continue;
      }
      fail("expected NOT_FOUND");
    }
  });
});
