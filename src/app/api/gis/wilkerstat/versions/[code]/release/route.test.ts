import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";

const { getServerSession, release } = hoisted(() => ({
  getServerSession: vi.fn(),
  release: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/wilkerstat", () => ({ wilkerstat: () => ({ release }) }));

import { POST } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const enumerator = { user: { id: "user-2", role: "ENUMERATOR" } };
const context = { params: Promise.resolve({ code: "2097.1" }) };

function request() {
  return new Request("http://localhost/api/gis/wilkerstat/versions/2097.1/release", { method: "POST" });
}

describe("POST /api/gis/wilkerstat/versions/:code/release", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    release.mockResolvedValue({
      versionCode: "2097.1",
      status: "ACTIVE",
      areaCounts: { PROVINSI: 1 },
      correspondences: 0,
      archivedVersionCode: null,
    });
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await POST(request(), context);

    expect(response.status).toBe(401);
    expect(release).not.toHaveBeenCalled();
  });

  test("enumerator → 403", async () => {
    getServerSession.mockResolvedValue(enumerator);

    const response = await POST(request(), context);

    expect(response.status).toBe(403);
    expect(release).not.toHaveBeenCalled();
  });

  test("belum siap → 409", async () => {
    release.mockRejectedValue(new AppError("CONFLICT", "Versi belum siap dirilis: Master File Desa belum diimpor"));

    const response = await POST(request(), context);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: "CONFLICT" });
  });

  test("admin → 201 ACTIVE", async () => {
    const response = await POST(request(), context);

    expect(release).toHaveBeenCalledWith("2097.1");
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ versionCode: "2097.1", status: "ACTIVE" });
  });
});
