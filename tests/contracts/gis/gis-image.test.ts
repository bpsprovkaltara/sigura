import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const dockerfile = readFileSync("services/gis/Dockerfile", "utf8");
const gisEntrypoint = readFileSync("services/gis/docker-entrypoint.sh", "utf8");
const webEntrypoint = readFileSync("scripts/docker-entrypoint.sh", "utf8");
const compose = readFileSync("docker-compose.yml", "utf8");

function gisService(): string {
  const start = compose.indexOf("\n  gis:");
  return compose.slice(start);
}

describe("GIS image contract", () => {
  it("does not reference the retired 20260723 migration", () => {
    expect(dockerfile).not.toContain("20260723");
    expect(gisEntrypoint).not.toContain("20260723");
    expect(existsSync("prisma/migrations/20260723000000_atomic_wilkerstat_import")).toBe(false);
  });

  it("leaves additive migrations to the web entrypoint and only waits in GIS", () => {
    expect(gisEntrypoint).not.toContain("prisma/migrations");
    expect(gisEntrypoint).not.toContain("--file");
    expect(webEntrypoint).toContain("20260719000000_submission_idempotency_v1_retirement");
    expect(webEntrypoint).toContain("20260725000000_wilkerstat_master_registry");
  });

  it("ships root src with the GIS tsconfig and starts after the app", () => {
    expect(dockerfile).toContain("COPY src ./src");
    expect(dockerfile).toContain("COPY tsconfig.json ./tsconfig.json");
    expect(dockerfile).toContain("WORKDIR /app/services/gis");
    expect(dockerfile).toContain('CMD ["bun", "run", "src/main.ts"]');
    expect(dockerfile).not.toMatch(/CMD \[[^\]]*tsx/);
    expect(gisEntrypoint).toContain("SELECT 1");
    expect(gisService()).toMatch(/depends_on:\n\s+app:\n\s+condition: service_healthy/);
    expect(compose).toContain("/api/auth/providers");
  });
});
