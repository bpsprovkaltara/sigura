import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
const playwright = readFileSync("playwright.config.ts", "utf8");

function e2eWebJob(): string {
  const start = workflow.indexOf("\n  e2e-web:\n");
  if (start === -1) throw new Error("missing e2e-web job");
  const job = workflow.slice(start + 1);
  const next = job.search(/\n  [A-Za-z]/);
  return next === -1 ? job : job.slice(0, next);
}

describe("CI e2e-web build is outside Playwright webServer", () => {
  it("builds Next in a prior step then sets E2E_SKIP_BUILD for Playwright", () => {
    const job = e2eWebJob();
    const buildAt = job.indexOf("name: Build web");
    const playAt = job.indexOf("name: Run web E2E role matrix");

    expect(buildAt).toBeGreaterThan(-1);
    expect(playAt).toBeGreaterThan(buildAt);
    expect(job.slice(buildAt, playAt)).toContain("bun run build");
    expect(job.slice(playAt)).toMatch(/E2E_SKIP_BUILD:\s*"1"/);
    expect(job.slice(playAt)).toContain("bun run test:e2e:web");
  });

  it("omits bun run build from the Playwright webServer when E2E_SKIP_BUILD is 1", () => {
    expect(playwright).toContain('process.env.E2E_SKIP_BUILD === "1" ? "" : "bun run build && "');
  });
});
