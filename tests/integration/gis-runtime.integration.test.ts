import { spawn, type ChildProcess } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { integrationDatabaseUrl } from "../../services/gis/test/integration-database";

// Menjalankan GIS dengan runtime image (bun dari direktori GIS). Runtime yang
// salah (mis. tsx) tetap start, tetapi DI Nest kosong sehingga guard → 500.
const port = 4700 + Math.floor(Math.random() * 200);
const baseUrl = `http://127.0.0.1:${port}`;
let gis: ChildProcess;
let output = "";

async function waitForListening(timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (gis.exitCode !== null) throw new Error(`GIS exited early:\n${output}`);
    if (output.includes("listening")) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`GIS did not start:\n${output}`);
}

beforeAll(async () => {
  gis = spawn("bun", ["run", "src/main.ts"], {
    cwd: "services/gis",
    env: {
      PATH: process.env.PATH,
      DATABASE_URL: integrationDatabaseUrl(),
      NEXTAUTH_SECRET: "gis-runtime-test-secret",
      PORT: String(port),
    },
  });
  gis.stdout?.on("data", (chunk) => (output += chunk));
  gis.stderr?.on("data", (chunk) => (output += chunk));
  await waitForListening(60_000);
});

afterAll(() => {
  gis?.kill();
});

describe("GIS runtime", () => {
  it("rejects a missing API key with 401", async () => {
    const response = await fetch(`${baseUrl}/areas`);
    expect(response.status).toBe(401);
  });

  it("resolves injected dependencies: unknown API key is 401, not 500", async () => {
    const response = await fetch(`${baseUrl}/areas`, { headers: { "X-API-Key": "unknown-key" } });
    expect(response.status).toBe(401);
  });
});
