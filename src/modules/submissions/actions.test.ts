import { beforeEach, describe, expect, test, vi } from "vitest";
import { AppError } from "@/core/errors/app-error";

const { currentActorOrNull, review, revalidatePath } = vi.hoisted(() => ({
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

  test("AppError domain → pesan; error lain dilempar", async () => {
    currentActorOrNull.mockResolvedValue(null);
    review.mockRejectedValueOnce(new AppError("FORBIDDEN", "Tidak diizinkan"));
    await expect(reviewSubmission("s1", "APPROVED")).resolves.toEqual({ success: false, error: "Tidak diizinkan" });
    review.mockRejectedValueOnce(new Error("db down"));
    await expect(reviewSubmission("s1", "APPROVED")).rejects.toThrow("db down");
  });
});
