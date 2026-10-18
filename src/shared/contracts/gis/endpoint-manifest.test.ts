import { describe, expect, it } from "vitest";
import { AppError } from "@/core/errors/app-error";
import { parseAreaPageQuery, toSearchParams } from "./endpoint-manifest";

function parsePage(record: Record<string, string | undefined>) {
  return parseAreaPageQuery(toSearchParams(record));
}

function expectValidation(run: () => unknown) {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: "VALIDATION" });
    return;
  }
  expect.fail("expected VALIDATION AppError");
}

describe("parseAreaPageQuery", () => {
  it("rejects q longer than 100 characters", () => {
    expectValidation(() => parsePage({ version: "2026.1", q: "x".repeat(101) }));
  });

  it("rejects page=0 and page=abc", () => {
    expectValidation(() => parsePage({ version: "2026.1", page: "0" }));
    expectValidation(() => parsePage({ version: "2026.1", page: "abc" }));
  });

  it("parses page=2&pageSize=50", () => {
    expect(parsePage({ version: "2026.1", page: "2", pageSize: "50" })).toMatchObject({
      page: 2,
      pageSize: 50,
    });
  });

  it("caps pageSize at 200", () => {
    expect(parsePage({ version: "2026.1", pageSize: "999" }).pageSize).toBe(200);
  });
});
