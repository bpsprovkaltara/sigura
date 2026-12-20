import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";

const { getServerSession, masterChoropleth } = hoisted(() => ({
  getServerSession: vi.fn(),
  masterChoropleth: vi.fn(),
}));

// Batas NextAuth dan komposisi thematic yang di-mock; guard, parser, dan withErrorMapping asli.
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/thematic", () => ({ thematic: () => ({ masterChoropleth }) }));

import { GET } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const categorical = {
  kind: "categorical",
  column: "klas",
  values: { "6501001": "Swadaya" },
  categories: ["Swadaya"],
};

function request(search = "") {
  return new Request(`http://localhost/api/gis/thematic/master/choropleth${search}`);
}

describe("GET /api/gis/thematic/master/choropleth", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    masterChoropleth.mockResolvedValue(categorical);
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401, use case tidak dipanggil", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await GET(request("?version=2026.1&level=DESA&column=klas"));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "UNAUTHORIZED", message: "Session internal tidak valid" });
    expect(masterChoropleth).not.toHaveBeenCalled();
  });

  test("session valid → 200 dengan choropleth master, semua query diteruskan, tanpa cache", async () => {
    const response = await GET(request("?version=2026.1&level=DESA&column=klas&parent=6501000"));

    expect(masterChoropleth).toHaveBeenCalledWith({
      versionCode: "2026.1",
      level: "DESA",
      column: "klas",
      parentCode: "6501000",
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(categorical);
  });

  test("kolom tanpa ?column= → 400, use case tidak dipanggil", async () => {
    const response = await GET(request("?version=2026.1&level=DESA"));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "VALIDATION", message: "Query param 'column' wajib diisi" });
    expect(masterChoropleth).not.toHaveBeenCalled();
  });

  test("kolom tak tersedia dari use case → 400; versi tak dikenal → 404", async () => {
    masterChoropleth.mockRejectedValueOnce(new AppError("VALIDATION", "Kolom luas tidak tersedia untuk level DESA"));
    const invalidColumn = await GET(request("?version=2026.1&level=DESA&column=luas"));
    expect(invalidColumn.status).toBe(400);
    expect(await invalidColumn.json()).toEqual({ error: "VALIDATION", message: "Kolom luas tidak tersedia untuk level DESA" });

    masterChoropleth.mockRejectedValueOnce(new AppError("NOT_FOUND", "Versi 1999.1 tidak ditemukan"));
    const unknownVersion = await GET(request("?version=1999.1&level=DESA&column=klas"));
    expect(unknownVersion.status).toBe(404);
    expect(await unknownVersion.json()).toEqual({ error: "NOT_FOUND", message: "Versi 1999.1 tidak ditemukan" });
  });
});
