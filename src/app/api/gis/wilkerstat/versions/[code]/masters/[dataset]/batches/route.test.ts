import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../../../../../tests/support/bun-compat";

const { getServerSession, listMasterBatches } = hoisted(() => ({
  getServerSession: vi.fn(),
  listMasterBatches: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/wilkerstat", () => ({
  wilkerstat: () => ({ listMasterBatches }),
}));

import { GET } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const enumerator = { user: { id: "user-2", role: "ENUMERATOR" } };
const context = { params: Promise.resolve({ code: "2098.1", dataset: "mfd" }) };

function request() {
  return new Request("http://localhost/api/gis/wilkerstat/versions/2098.1/masters/mfd/batches");
}

describe("GET /api/gis/wilkerstat/versions/:code/masters/:dataset/batches", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    listMasterBatches.mockResolvedValue([]);
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await GET(request(), context);

    expect(response.status).toBe(401);
    expect(listMasterBatches).not.toHaveBeenCalled();
  });

  test("enumerator → 403", async () => {
    getServerSession.mockResolvedValue(enumerator);

    const response = await GET(request(), context);

    expect(response.status).toBe(403);
    expect(listMasterBatches).not.toHaveBeenCalled();
  });

  test("admin → daftar batch, Cache-Control no-store", async () => {
    listMasterBatches.mockResolvedValue([{ id: "batch-1", current: true, files: [] }]);

    const response = await GET(request(), context);

    expect(listMasterBatches).toHaveBeenCalledWith("2098.1", "mfd");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual([{ id: "batch-1", current: true, files: [] }]);
  });
});
