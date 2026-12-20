import { describe, expect, test, vi } from "bun:test";
import { PrismaSubmissionGeometryRepository } from "./prisma-submission-geometry";

describe("PrismaSubmissionGeometryRepository", () => {
  test("queries the ACTIVE SLS polygon with longitude before latitude", async () => {
    const queryRaw = vi.fn(async () => [{ code: "6501010001", name: "SLS A" }]);
    const repository = new PrismaSubmissionGeometryRepository({ $queryRaw: queryRaw } as never);

    await expect(repository.findContainingSls("ver-1", 2.8, 117.5)).resolves.toEqual({
      code: "6501010001",
      name: "SLS A",
    });

    const sql = (queryRaw.mock.calls[0]?.[0] as string[]).join(" ");
    expect(sql).toContain("ST_Contains");
    expect(sql).toContain("'SLS'::\"AreaLevel\"");
    expect(queryRaw.mock.calls[0]?.slice(1)).toEqual(["ver-1", 117.5, 2.8]);
  });

  test("returns null when the point hits no SLS", async () => {
    const repository = new PrismaSubmissionGeometryRepository({
      $queryRaw: vi.fn(async () => []),
    } as never);
    await expect(repository.findContainingSls("ver-1", 0, 0)).resolves.toBeNull();
  });

  test("writes the caller transaction point onto Submission and Attachment", async () => {
    const executeRaw = vi.fn(async () => 1);
    const repository = new PrismaSubmissionGeometryRepository({} as never);
    const tx = { $executeRaw: executeRaw };

    await repository.writeSubmissionPoint(tx as never, "sub-1", 117.5, 2.8);
    await repository.writeAttachmentPoint(tx as never, "att-1", 117.5, 2.8);

    expect((executeRaw.mock.calls[0]?.[0] as string[]).join(" ")).toContain('UPDATE "Submission"');
    expect((executeRaw.mock.calls[1]?.[0] as string[]).join(" ")).toContain('UPDATE "Attachment"');
    expect(executeRaw.mock.calls[0]?.slice(1)).toEqual([117.5, 2.8, "sub-1"]);
    expect(executeRaw.mock.calls[1]?.slice(1)).toEqual([117.5, 2.8, "att-1"]);
  });
});
