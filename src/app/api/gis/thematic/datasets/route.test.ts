import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../tests/support/bun-compat";

const { getServerSession, listDatasets } = hoisted(() => ({
  getServerSession: vi.fn(),
  listDatasets: vi.fn(),
}));

// Batas NextAuth dan komposisi thematic yang di-mock; guard, parser, dan withErrorMapping asli.
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/thematic", () => ({ thematic: () => ({ listDatasets }) }));

import { GET } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const datasetRecord = {
  id: "dataset-1",
  name: "Jumlah penduduk",
  description: null,
  source: "BPS",
  versionId: "version-1",
  level: "DESA",
  columns: [{ key: "jumlah", label: "Jumlah", type: "number" }],
  createdById: "user-1",
  createdAt: new Date("2026-01-01T00:00:00Z"),
  version: { code: "2026.1", status: "ACTIVE" },
  _count: { rows: 3 },
};

function request(search = "") {
  return new Request(`http://localhost/api/gis/thematic/datasets${search}`);
}

describe("GET /api/gis/thematic/datasets", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    listDatasets.mockResolvedValue([datasetRecord]);
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401, use case tidak dipanggil", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "UNAUTHORIZED", message: "Session internal tidak valid" });
    expect(listDatasets).not.toHaveBeenCalled();
  });

  test("secret kosong → 401 lewat handler, session tidak dibaca", async () => {
    stubEnv("NEXTAUTH_SECRET", "");

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "UNAUTHORIZED", message: "Session internal tidak valid" });
    expect(getServerSession).not.toHaveBeenCalled();
    expect(listDatasets).not.toHaveBeenCalled();
  });

  test("session valid → 200 dengan daftar dataset, tanpa cache", async () => {
    const response = await GET(request("?version=2026.1&level=DESA"));

    expect(listDatasets).toHaveBeenCalledWith({ versionCode: "2026.1", level: "DESA" });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toMatchObject([{ id: "dataset-1", version: { code: "2026.1" } }]);
  });

  test("tanpa query → daftar tanpa filter", async () => {
    await GET(request("?version=&level="));

    expect(listDatasets).toHaveBeenCalledWith({ versionCode: undefined, level: undefined });
  });
});
