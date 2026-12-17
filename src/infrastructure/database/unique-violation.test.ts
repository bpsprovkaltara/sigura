import { Prisma } from "@prisma/client";
import { describe, expect, test } from "bun:test";
import { AppError } from "@/core/errors/app-error";
import { conflictOnUnique, conflictOnWilkerstatSlot } from "./unique-violation";

function uniqueViolation(target: unknown) {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "5.22.0",
    meta: { target },
  });
}

describe("conflictOnWilkerstatSlot", () => {
  test("P2002 pada slot current (scopeCode+dataset) menjadi CONFLICT", async () => {
    await expect(
      conflictOnWilkerstatSlot(
        async () => {
          throw uniqueViolation(["versionId", "dataset", "scopeCode"]);
        },
        "Import Master File Desa lain sedang berjalan untuk versi ini — coba lagi",
      ),
    ).rejects.toMatchObject<AppError>({
      code: "CONFLICT",
      message: "Import Master File Desa lain sedang berjalan untuk versi ini — coba lagi",
    });
  });

  test("P2002 unik lain diteruskan, bukan CONFLICT slot", async () => {
    const error = uniqueViolation(["email"]);
    await expect(
      conflictOnWilkerstatSlot(async () => {
        throw error;
      }, "Import lain sedang berjalan"),
    ).rejects.toBe(error);
  });
});

describe("conflictOnUnique", () => {
  test("setiap P2002 menjadi CONFLICT", async () => {
    await expect(
      conflictOnUnique(async () => {
        throw uniqueViolation(["email"]);
      }, "email dipakai"),
    ).rejects.toMatchObject<AppError>({ code: "CONFLICT", message: "email dipakai" });
  });
});
