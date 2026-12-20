import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "../../support/bun-compat";
import { AppError } from "@/core/errors/app-error";

const { list, listPage, geojson, requireInternalUser, requireGisRead } = hoisted(() => ({
  list: vi.fn(),
  listPage: vi.fn(),
  geojson: vi.fn(),
  requireInternalUser: vi.fn(),
  requireGisRead: vi.fn(),
}));

vi.mock("@/application/composition/areas", () => ({
  areas: () => ({ list, listPage, geojson }),
}));
vi.mock("@/infrastructure/auth/require-internal-user", () => ({ requireInternalUser }));
vi.mock("@/application/policies/gis-access", () => ({ requireGisRead }));

const actor = { id: "admin-1", role: "ADMIN" as const };
const area = { code: "6501", name: "KAB TEST", level: "KABUPATEN" as const, parentCode: "65", attrs: null };

describe("GIS Area route contracts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireInternalUser.mockResolvedValue(actor);
    requireGisRead.mockReturnValue(actor);
  });

  it("returns 401 when the caller has no internal session", async () => {
    requireInternalUser.mockRejectedValue(new AppError("UNAUTHORIZED", "Session internal tidak valid"));
    const { GET } = await import("@/app/api/gis/areas/route");

    const response = await GET(new Request("http://sigura.test/api/gis/areas?version=2026.1&level=KABUPATEN"));

    expect(response.status).toBe(401);
  });

  it("validates required Area list query fields before invoking its use case", async () => {
    const { GET } = await import("@/app/api/gis/areas/route");

    const response = await GET(new Request("http://sigura.test/api/gis/areas?version=2026.1&level=INVALID"));

    expect(response.status).toBe(400);
    expect(list).not.toHaveBeenCalled();
  });

  it("returns the Area list after internal authorization", async () => {
    list.mockResolvedValue([area]);
    const { GET } = await import("@/app/api/gis/areas/route");

    const response = await GET(new Request("http://sigura.test/api/gis/areas?version=2026.1&level=KABUPATEN&parent=65"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual([area]);
    expect(requireGisRead).toHaveBeenCalledWith(actor);
    expect(list).toHaveBeenCalledWith({ version: "2026.1", level: "KABUPATEN", parentCode: "65" });
  });

  it("validates pagination and caps pageSize at 200", async () => {
    listPage.mockResolvedValue({ rows: [area], total: 1 });
    const { GET } = await import("@/app/api/gis/areas/list/route");

    const invalid = await GET(new Request("http://sigura.test/api/gis/areas/list?version=2026.1&page=0"));
    const valid = await GET(new Request("http://sigura.test/api/gis/areas/list?version=2026.1&page=2&pageSize=999"));

    expect(invalid.status).toBe(400);
    expect(valid.status).toBe(200);
    expect(listPage).toHaveBeenCalledWith({ version: "2026.1", page: 2, pageSize: 200 });
  });

  it("maps an unknown version to 404", async () => {
    list.mockRejectedValue(new AppError("NOT_FOUND", "Versi tidak ditemukan"));
    const { GET } = await import("@/app/api/gis/areas/route");

    const response = await GET(new Request("http://sigura.test/api/gis/areas?version=2025.2&level=KABUPATEN"));

    expect(response.status).toBe(404);
  });

  it("sets the GeoJSON cache contract from the version mutability", async () => {
    geojson
      .mockResolvedValueOnce({ featureCollection: { type: "FeatureCollection", features: [] }, cacheable: true })
      .mockResolvedValueOnce({ featureCollection: { type: "FeatureCollection", features: [] }, cacheable: false });
    const { GET } = await import("@/app/api/gis/areas/geojson/route");

    const final = await GET(new Request("http://sigura.test/api/gis/areas/geojson?version=2026.1&level=KABUPATEN"));
    const draft = await GET(new Request("http://sigura.test/api/gis/areas/geojson?version=2026.2&level=KABUPATEN"));

    expect(final.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(draft.headers.get("cache-control")).toBe("no-store");
  });
});
