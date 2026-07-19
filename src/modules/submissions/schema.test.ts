import { describe, expect, test } from "bun:test";
import { publicSubmitEnvelopeSchema, syncSubmitEnvelopeSchema } from "./schema";

const base = {
  formVersionId: "cm12345678901234567890123",
  projectSlug: "pendataan",
  formSlug: "usaha",
  answers: { nama: "Warung" },
};

describe("submission envelope version pin", () => {
  test("public submission wajib membawa formVersionId", () => {
    const withoutVersion = { ...base } as Partial<typeof base>;
    delete withoutVersion.formVersionId;
    expect(publicSubmitEnvelopeSchema.safeParse(withoutVersion).success).toBe(false);
    expect(publicSubmitEnvelopeSchema.safeParse(base).success).toBe(true);
  });

  test("sync wajib membawa clientSubmissionId UUID", () => {
    expect(syncSubmitEnvelopeSchema.safeParse(base).success).toBe(false);
    expect(
      syncSubmitEnvelopeSchema.safeParse({
        ...base,
        clientSubmissionId: "550e8400-e29b-41d4-a716-446655440000",
      }).success
    ).toBe(true);
  });

  test("envelope menolak key top-level asing", () => {
    expect(publicSubmitEnvelopeSchema.safeParse({ ...base, injected: true }).success).toBe(false);
  });

  test("areaVersionCode opsional tetapi harus non-kosong bila ada", () => {
    expect(publicSubmitEnvelopeSchema.safeParse({ ...base, areaVersionCode: "2024.1" }).success).toBe(true);
    expect(publicSubmitEnvelopeSchema.safeParse({ ...base, areaVersionCode: "" }).success).toBe(false);
  });
});
