import { readFileSync } from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const { getToken, fetchSpy } = vi.hoisted(() => ({
  getToken: vi.fn(),
  fetchSpy: vi.fn(),
}));

vi.mock("next-auth/jwt", () => ({ getToken }));

import { GET } from "@/app/api/gis-proxy/[...path]/route";

describe("GIS browser proxy routing", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("preserves every GIS path segment and query string when forwarding", async () => {
    getToken.mockResolvedValue("session-token");
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const response = await GET(
      new NextRequest("http://sigura.local/api/gis/wilkerstat/areas?version=2026.1"),
      { params: Promise.resolve({ path: ["wilkerstat", "areas"] }) },
    );

    expect(response.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledWith(
      "http://localhost:4000/wilkerstat/areas?version=2026.1",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({ authorization: "Bearer session-token" }),
      }),
    );
  });

  it("keeps the proxy fail-closed for requests without a session", async () => {
    getToken.mockResolvedValue(null);

    const response = await GET(
      new NextRequest("http://sigura.local/api/gis/wilkerstat"),
      { params: Promise.resolve({ path: ["wilkerstat"] }) },
    );

    expect(response.status).toBe(401);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("GIS rewrite position", () => {
  it("keeps the /api/gis rewrite in fallback so dynamic Next routes under /api/gis are reachable", () => {
    // afterFiles dievaluasi sebelum rute dinamis Next, sehingga /api/gis/thematic/datasets/[id]/...
    // tidak pernah tercapai bila rewrite ada di sana (Next 16 resolve-routes.js).
    const source = readFileSync(path.resolve(process.cwd(), "next.config.ts"), "utf8");

    expect(source).toMatch(/fallback:\s*\[[\s\S]*?source: "\/api\/gis\/:path\+"/);
    expect(source).not.toMatch(/\bafterFiles\s*:/);
    expect(source).toMatch(/destination: "\/api\/gis-proxy\/:path\*"/);
  });
});
