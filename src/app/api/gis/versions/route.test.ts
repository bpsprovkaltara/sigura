import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const { getServerSession, listVersions } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  listVersions: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/wilkerstat", () => ({ wilkerstat: () => ({ listVersions }) }));

import { GET } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const enumerator = { user: { id: "user-2", role: "ENUMERATOR" } };
const versions = [
  {
    id: "ver-1",
    code: "2097.1",
    year: 2097,
    semester: 1,
    status: "DRAFT",
    legacy: false,
    importedAt: null,
  },
];

function request() {
  return new Request("http://localhost/api/gis/versions");
}

describe("GET /api/gis/versions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("NEXTAUTH_SECRET", "test-secret");
    vi.stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    listVersions.mockResolvedValue(versions);
  });

  afterEach(() => vi.unstubAllEnvs());

  test("tanpa session → 401, use case tidak dipanggil", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "UNAUTHORIZED", message: "Session internal tidak valid" });
    expect(listVersions).not.toHaveBeenCalled();
  });

  test("secret kosong → 401, session tidak dibaca", async () => {
    vi.stubEnv("NEXTAUTH_SECRET", "");

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(getServerSession).not.toHaveBeenCalled();
    expect(listVersions).not.toHaveBeenCalled();
  });

  test("enumerator yang login → 200 daftar versi", async () => {
    getServerSession.mockResolvedValue(enumerator);

    const response = await GET(request());

    expect(listVersions).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(versions);
  });
});
