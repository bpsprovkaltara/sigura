import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../../tests/support/bun-compat";

const { getServerSession, masterColumns } = hoisted(() => ({
  getServerSession: vi.fn(),
  masterColumns: vi.fn(),
}));

// Batas NextAuth dan komposisi thematic yang di-mock; guard, parser, dan withErrorMapping asli.
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/thematic", () => ({ thematic: () => ({ masterColumns }) }));

import { GET } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const desaColumns = [
  { key: "klas", label: "Klasifikasi", kind: "categorical" },
  { key: "status_desa", label: "Status Desa", kind: "categorical" },
];

function request(search = "") {
  return new Request(`http://localhost/api/gis/thematic/master/columns${search}`);
}

describe("GET /api/gis/thematic/master/columns", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    masterColumns.mockReturnValue(desaColumns);
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401, use case tidak dipanggil", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await GET(request("?level=DESA"));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "UNAUTHORIZED", message: "Session internal tidak valid" });
    expect(masterColumns).not.toHaveBeenCalled();
  });

  test("session valid → 200 dengan kolom master untuk level, tanpa cache", async () => {
    const response = await GET(request("?level=DESA"));

    expect(masterColumns).toHaveBeenCalledWith("DESA");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(desaColumns);
  });

  test("tanpa ?level= → 400 'Level tidak valid: undefined', use case tidak dipanggil", async () => {
    const response = await GET(request());

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "VALIDATION", message: "Level tidak valid: undefined" });
    expect(masterColumns).not.toHaveBeenCalled();
  });
});
