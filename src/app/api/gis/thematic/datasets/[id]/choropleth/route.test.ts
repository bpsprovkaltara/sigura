import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";

const { getServerSession, datasetChoropleth } = hoisted(() => ({
  getServerSession: vi.fn(),
  datasetChoropleth: vi.fn(),
}));

// Batas NextAuth dan komposisi thematic yang di-mock; guard, parser, dan withErrorMapping asli.
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/thematic", () => ({ thematic: () => ({ datasetChoropleth }) }));

import { GET } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const choropleth = { values: { "6501001": 10, "6501002": 20 }, breaks: [10, 10, 10, 20, 20, 20], column: "jumlah" };
const context = { params: Promise.resolve({ id: "dataset-1" }) };

function request(search = "") {
  return new Request(`http://localhost/api/gis/thematic/datasets/dataset-1/choropleth${search}`);
}

describe("GET /api/gis/thematic/datasets/:id/choropleth", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    datasetChoropleth.mockResolvedValue(choropleth);
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401, use case tidak dipanggil", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await GET(request("?column=jumlah"), context);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "UNAUTHORIZED", message: "Session internal tidak valid" });
    expect(datasetChoropleth).not.toHaveBeenCalled();
  });

  test("session valid → 200 dengan nilai + breaks, :id dan ?column= diteruskan, tanpa cache", async () => {
    const response = await GET(request("?column=jumlah"), context);

    expect(datasetChoropleth).toHaveBeenCalledWith({ datasetId: "dataset-1", column: "jumlah" });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(choropleth);
  });

  test("tanpa ?column= → 400 sebelum dataset dicari (urutan Nest)", async () => {
    const response = await GET(request(), context);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "VALIDATION", message: "Query param 'column' wajib diisi" });
    expect(datasetChoropleth).not.toHaveBeenCalled();
  });

  test("tanpa nilai numerik dari use case → 400 dengan pesan use case", async () => {
    datasetChoropleth.mockRejectedValue(new AppError("VALIDATION", "Tidak ada nilai numerik untuk kolom ini"));

    const response = await GET(request("?column=keterangan"), context);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "VALIDATION", message: "Tidak ada nilai numerik untuk kolom ini" });
  });
});
