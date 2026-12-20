import { beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted } from "../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";

const { currentActorOrNull, review, revalidatePath } = hoisted(() => ({
  currentActorOrNull: vi.fn(),
  review: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/application/composition/auth", () => ({ currentActorOrNull }));
vi.mock("@/application/composition/submissions", () => ({ submissions: () => ({ review }) }));

import { reviewSubmission } from "./actions";

describe("reviewSubmission action", () => {
  beforeEach(() => vi.resetAllMocks());

  test("sukses → revalidate halaman review kegiatan", async () => {
    currentActorOrNull.mockResolvedValue({ id: "a", role: "ADMIN" });
    review.mockResolvedValue({ projectSlug: "survei" });
    await expect(reviewSubmission("s1", "REJECTED", "foto buram")).resolves.toEqual({ success: true });
    expect(review).toHaveBeenCalledWith({ id: "a", role: "ADMIN" }, { submissionId: "s1", decision: "REJECTED", note: "foto buram" });
    expect(revalidatePath).toHaveBeenCalledWith("/kegiatan/survei/review");
  });

  test("input di luar kontrak ditolak di boundary tanpa memanggil core", async () => {
    const bad: [unknown, unknown, unknown][] = [
      ["s1", "PENDING", undefined],
      ["s1", "DRAFT", undefined],
      ["", "APPROVED", undefined],
      [42, "APPROVED", undefined],
      ["s1", "APPROVED", "x".repeat(2001)],
    ];
    for (const [id, decision, note] of bad) {
      // @ts-expect-error Server Action adalah endpoint POST publik: argumen tidak dijamin tipe TS.
      await expect(reviewSubmission(id, decision, note)).resolves.toEqual({ success: false, error: "Input tidak valid" });
    }
    expect(review).not.toHaveBeenCalled();
  });

  test("AppError domain → pesan; error lain dilempar", async () => {
    currentActorOrNull.mockResolvedValue(null);
    review.mockRejectedValueOnce(new AppError("FORBIDDEN", "Tidak diizinkan"));
    await expect(reviewSubmission("s1", "APPROVED")).resolves.toEqual({ success: false, error: "Tidak diizinkan" });
    review.mockRejectedValueOnce(new Error("db down"));
    await expect(reviewSubmission("s1", "APPROVED")).rejects.toThrow("db down");
  });
});
