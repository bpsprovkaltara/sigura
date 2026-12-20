import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";

const { getServerSession, report } = hoisted(() => ({
  getServerSession: vi.fn(),
  report: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/wilkerstat", () => ({ wilkerstat: () => ({ report }) }));

import { GET } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const enumerator = { user: { id: "user-2", role: "ENUMERATOR" } };
const context = { params: Promise.resolve({ code: "2097.1" }) };
const readiness = {
  version: { id: "ver-1", code: "2097.1", status: "DRAFT" },
  slots: [],
  checks: [],
  warnings: [],
  blockers: ["Master File Desa belum diimpor"],
  releasable: false,
};

function request(code = "2097.1") {
  return new Request(`http://localhost/api/gis/wilkerstat/versions/${code}`);
}

describe("GET /api/gis/wilkerstat/versions/:code", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    report.mockResolvedValue(readiness);
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await GET(request(), context);

    expect(response.status).toBe(401);
    expect(report).not.toHaveBeenCalled();
  });

  test("enumerator → 403", async () => {
    getServerSession.mockResolvedValue(enumerator);

    const response = await GET(request(), context);

    expect(response.status).toBe(403);
    expect(report).not.toHaveBeenCalled();
  });

  test("versi tidak ada → 404", async () => {
    report.mockRejectedValue(new AppError("NOT_FOUND", "Versi 2097.1 tidak ditemukan"));

    const response = await GET(request(), context);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "NOT_FOUND", message: "Versi 2097.1 tidak ditemukan" });
  });

  test("admin → laporan readiness, Cache-Control no-store", async () => {
    const response = await GET(request(), context);

    expect(report).toHaveBeenCalledWith("2097.1");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ releasable: false, blockers: ["Master File Desa belum diimpor"] });
  });
});
