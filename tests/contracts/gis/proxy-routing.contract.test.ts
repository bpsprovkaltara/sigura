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
