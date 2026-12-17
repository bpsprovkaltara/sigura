import { describe, expect, test } from "bun:test";
import { classifyOutboxRow, toSyncPayload } from "./outbox-policy";

const completeRow = {
  id: 1,
  clientSubmissionId: "550e8400-e29b-41d4-a716-446655440000",
  ownerUserId: "user-a",
  formVersionId: "form-version-1",
  projectSlug: "project",
  formSlug: "form",
  answers: { kode_wilayah: "65010100010001" },
  areaVersionCode: "2024.1",
  createdAt: new Date("2026-07-19T00:00:00Z"),
  syncStatus: "pending" as const,
};

describe("outbox replay policy", () => {
  test("row legacy tanpa identitas versi diblokir", () => {
    const legacy = { ...completeRow, formVersionId: undefined };
    expect(classifyOutboxRow(legacy, "user-a")).toEqual({
      action: "block",
      code: "FORM_VERSION_REQUIRED",
    });
  });

  test("row milik akun lain tidak dikirim", () => {
    expect(classifyOutboxRow(completeRow, "user-b")).toEqual({
      action: "skip",
      code: "OWNER_MISMATCH",
    });
  });

  test("row lengkap milik session aktif siap direplay", () => {
    expect(classifyOutboxRow(completeRow, "user-a")).toEqual({ action: "send" });
  });

  test("payload sync membawa pin form, idempotency key, dan versi wilayah", () => {
    expect(toSyncPayload(completeRow)).toEqual({
      clientSubmissionId: completeRow.clientSubmissionId,
      formVersionId: completeRow.formVersionId,
      projectSlug: completeRow.projectSlug,
      formSlug: completeRow.formSlug,
      answers: completeRow.answers,
      areaVersionCode: "2024.1",
    });
  });
});
