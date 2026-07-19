import { describe, expect, it } from "bun:test";
import { legacyApiGone } from "./legacy-api";

describe("legacyApiGone", () => {
  it("returns a stable 410 contract", async () => {
    const response = legacyApiGone();
    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({
      error: "API_RETIRED",
      message: "Endpoint SIGURA v1 telah dihentikan. Gunakan API kegiatan dan submission v2.",
    });
  });
});
