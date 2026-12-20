import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../../../tests/support/bun-compat";

const { getServerSession, commit } = hoisted(() => ({
  getServerSession: vi.fn(),
  commit: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/thematic", () => ({ thematic: () => ({ commit }) }));

import { POST } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const enumerator = { user: { id: "user-2", role: "ENUMERATOR" } };
const context = { params: Promise.resolve({ id: "import-1" }) };
const mapping = {
  name: "Penduduk",
  joinColumn: "kode",
  level: "DESA",
  columns: [{ key: "jumlah", label: "Jumlah", type: "number" }],
};

function jsonRequest(body: unknown = mapping) {
  return new Request("http://localhost/api/gis/thematic/import/import-1/commit", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/gis/thematic/import/:id/commit", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    commit.mockResolvedValue({ datasetId: "dataset-1", rowCount: 2, unmatchedCodes: [], duplicateCodes: [], mode: "new" });
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401, use case tidak dipanggil", async () => {
    getServerSession.mockResolvedValue(null);
    const request = jsonRequest();
    const json = vi.spyOn(request, "json");

    const response = await POST(request, context);

    expect(response.status).toBe(401);
    expect(json).not.toHaveBeenCalled();
    expect(commit).not.toHaveBeenCalled();
  });

  test("enumerator → 403, badan tidak dibaca", async () => {
    getServerSession.mockResolvedValue(enumerator);
    const request = jsonRequest();
    const json = vi.spyOn(request, "json");

    const response = await POST(request, context);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "FORBIDDEN", message: "Operasi ini membutuhkan ADMIN" });
    expect(json).not.toHaveBeenCalled();
    expect(commit).not.toHaveBeenCalled();
  });

  test("admin → commit dengan id, mapping, dan createdById dari session", async () => {
    const response = await POST(jsonRequest(), context);

    expect(commit).toHaveBeenCalledWith("import-1", mapping, "user-1");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ datasetId: "dataset-1", mode: "new" });
  });
});
