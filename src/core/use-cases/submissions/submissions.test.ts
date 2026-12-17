import { describe, expect, test } from "bun:test";
import type { Actor } from "@/core/entities/actor";
import { REVIEW_DECISIONS, type SubmissionStatus } from "@/core/entities/submission";
import type { SubmissionRepository } from "@/core/repositories/submission-repository";
import { getSubmissionStats, listPendingSubmissions, listSubmissions, listSubmissionsForExport } from "./read-submissions";
import { reviewSubmission } from "./review-submission";

type Review = Parameters<SubmissionRepository["recordReview"]>[0];

function fakeRepository(status: SubmissionStatus = "PENDING", overrides: Partial<SubmissionRepository> = {}) {
  const reviews: Review[] = [];
  const pages: { limit: number; offset: number }[] = [];
  const repository: SubmissionRepository = {
    findByClientId: async () => null,
    createWithStatusLog: async () => ({ status: "created", id: "new" }),
    memberRole: async (userId) => ({ manager: "MANAGER", reviewer: "REVIEWER", viewer: "VIEWER" })[userId] ?? null,
    findReviewRef: async (id) => (id === "s1" ? { id, projectId: "p1", projectSlug: "survei", status } : null),
    recordReview: async (input) => {
      reviews.push(input);
      return true;
    },
    listPage: async (_p, _f, page) => {
      pages.push(page);
      return [];
    },
    count: async () => 42,
    listForExport: async () => [],
    listPending: async () => [],
    countByStatus: async () => [],
    countByFormVersion: async () => [],
    ...overrides,
  };
  return { repository, reviews, pages };
}

const actor = (id: string, role: Actor["role"] = "SUPERVISOR"): Actor => ({ id, role });
const decide = { submissionId: "s1", decision: "APPROVED" as const };

describe("reviewSubmission", () => {
  test("submission tidak ada → NOT_FOUND sebelum cek izin", async () => {
    const { repository } = fakeRepository();
    await expect(reviewSubmission(repository, null, { ...decide, submissionId: "x" })).rejects.toMatchObject({
      message: "Submission tidak ditemukan",
    });
  });

  test("keputusan di luar APPROVED/REJECTED/REVISION → VALIDATION, StatusLog tidak ditulis", async () => {
    const { repository, reviews } = fakeRepository();
    const input = { ...decide, decision: "PENDING" as unknown as "APPROVED" };
    await expect(reviewSubmission(repository, actor("admin", "ADMIN"), input)).rejects.toMatchObject({ code: "VALIDATION" });
    expect(reviews).toHaveLength(0);
  });

  test("tanpa actor, VIEWER, dan non-member ditolak", async () => {
    const { repository, reviews } = fakeRepository();
    for (const who of [null, actor("viewer"), actor("orang-lain", "ENUMERATOR")]) {
      await expect(reviewSubmission(repository, who, decide)).rejects.toMatchObject({ code: "FORBIDDEN", message: "Tidak diizinkan" });
    }
    expect(reviews).toHaveLength(0);
  });

  test("ADMIN, MANAGER, dan REVIEWER boleh mereview; StatusLog mencatat transisi dan reviewer", async () => {
    for (const who of [actor("admin", "ADMIN"), actor("manager"), actor("reviewer")]) {
      for (const decision of REVIEW_DECISIONS) {
        const { repository, reviews } = fakeRepository();
        await expect(reviewSubmission(repository, who, { ...decide, decision, note: "ok" })).resolves.toEqual({ projectSlug: "survei" });
        expect(reviews).toEqual([{ submissionId: "s1", fromStatus: "PENDING", toStatus: decision, changedById: who.id, note: "ok" }]);
      }
    }
  });

  test("kalah balapan: recordReview tidak berlaku → CONFLICT 'Submission ini sudah direview'", async () => {
    const { repository } = fakeRepository("PENDING", { recordReview: async () => false });
    await expect(reviewSubmission(repository, actor("admin", "ADMIN"), decide)).rejects.toMatchObject({
      code: "CONFLICT",
      message: "Submission ini sudah direview",
    });
  });

  test("submission yang bukan PENDING → 'Submission ini sudah direview'", async () => {
    const { repository, reviews } = fakeRepository("APPROVED");
    await expect(reviewSubmission(repository, actor("admin", "ADMIN"), decide)).rejects.toMatchObject({
      message: "Submission ini sudah direview",
    });
    expect(reviews).toHaveLength(0);
  });
});

describe("read submissions", () => {
  const readAdmin: Actor = { id: "admin", role: "ADMIN" };

  test("hanya ADMIN; selain itu FORBIDDEN tanpa membaca repository", async () => {
    let reads = 0;
    const counted = async () => {
      reads++;
      return [];
    };
    const { repository } = fakeRepository("PENDING", { listPage: counted, listForExport: counted, listPending: counted, countByStatus: counted });
    for (const actor of [null, { id: "s", role: "SUPERVISOR" } as Actor, { id: "e", role: "ENUMERATOR" } as Actor]) {
      await expect(listSubmissions(repository, actor, "p1", { page: 1, pageSize: 10 })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(listSubmissionsForExport(repository, actor, "p1", {})).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(listPendingSubmissions(repository, actor, "p1")).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(getSubmissionStats(repository, actor, "p1")).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
    expect(reads).toBe(0);
    await expect(listPendingSubmissions(repository, readAdmin, "p1")).resolves.toEqual([]);
  });

  test("listSubmissions menghitung offset dari page dan pageSize", async () => {
    const { repository, pages } = fakeRepository();
    await expect(listSubmissions(repository, readAdmin, "p1", { page: 3, pageSize: 25 })).resolves.toEqual({ rows: [], total: 42, page: 3 });
    expect(pages).toEqual([{ limit: 25, offset: 50 }]);
  });

  test("page/pageSize tidak valid di-clamp: offset tidak pernah Infinity atau di luar bigint", async () => {
    const { repository, pages } = fakeRepository();
    const effective: number[] = [];
    for (const page of [Infinity, Number.NaN, -3, 0, 2.5, 1e300]) {
      effective.push((await listSubmissions(repository, readAdmin, "p1", { page, pageSize: 25 })).page);
    }
    expect(effective).toEqual([1, 1, 1, 1, 2, 1]);
    await listSubmissions(repository, readAdmin, "p1", { page: 2, pageSize: 1e9 });
    await listSubmissions(repository, readAdmin, "p1", { page: 2, pageSize: 0 });
    expect(pages).toEqual([
      ...Array(4).fill({ limit: 25, offset: 0 }),
      { limit: 25, offset: 25 },
      { limit: 25, offset: 0 },
      { limit: 200, offset: 200 },
      { limit: 1, offset: 1 },
    ]);
  });

  test("status di luar SubmissionStatus (mis. sentinel __all__) dibuang sebelum ke repository", async () => {
    const seen: unknown[] = [];
    const { repository } = fakeRepository("PENDING", {
      listPage: async (_p, filters) => {
        seen.push(filters);
        return [];
      },
      count: async (_p, filters) => {
        seen.push(filters);
        return 0;
      },
      listForExport: async (_p, filters) => {
        seen.push(filters);
        return [];
      },
    });
    await listSubmissions(repository, readAdmin, "p1", { status: "__all__", formId: "f1", page: 1, pageSize: 10 });
    await listSubmissionsForExport(repository, readAdmin, "p1", { status: "bogus" });
    await listSubmissionsForExport(repository, readAdmin, "p1", { status: "APPROVED" });
    expect(seen).toEqual([{ status: undefined, formId: "f1" }, { status: undefined, formId: "f1" }, { status: undefined }, { status: "APPROVED" }]);
  });

  test("stats menjumlah per status dan menggabungkan versi form bernama sama", async () => {
    const { repository } = fakeRepository("PENDING", {
      countByStatus: async () => [
        { status: "PENDING", count: 3 },
        { status: "APPROVED", count: 2 },
      ],
      countByFormVersion: async () => [
        { formName: "Form A", count: 3 },
        { formName: "Form A", count: 1 },
        { formName: null, count: 1 },
      ],
    });
    await expect(getSubmissionStats(repository, readAdmin, "p1")).resolves.toEqual({
      total: 5,
      byStatus: { PENDING: 3, APPROVED: 2 },
      byForm: [
        { name: "Form A", count: 4 },
        { name: "?", count: 1 },
      ],
    });
  });
});
