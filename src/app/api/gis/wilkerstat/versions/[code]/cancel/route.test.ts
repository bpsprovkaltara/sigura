import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../../../tests/support/bun-compat";

const { getServerSession, cancelVersion } = hoisted(() => ({
  getServerSession: vi.fn(),
  cancelVersion: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/wilkerstat", () => ({ wilkerstat: () => ({ cancelVersion }) }));

import { POST } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const enumerator = { user: { id: "user-2", role: "ENUMERATOR" } };
const context = { params: Promise.resolve({ code: "2097.1" }) };

function request() {
  return new Request("http://localhost/api/gis/wilkerstat/versions/2097.1/cancel", { method: "POST" });
}

describe("POST /api/gis/wilkerstat/versions/:code/cancel", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    cancelVersion.mockResolvedValue({ code: "2097.1", status: "CANCELLED" });
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await POST(request(), context);

    expect(response.status).toBe(401);
    expect(cancelVersion).not.toHaveBeenCalled();
  });

  test("enumerator → 403", async () => {
    getServerSession.mockResolvedValue(enumerator);

    const response = await POST(request(), context);

    expect(response.status).toBe(403);
    expect(cancelVersion).not.toHaveBeenCalled();
  });

  test("admin → 201 CANCELLED", async () => {
    const response = await POST(request(), context);

    expect(cancelVersion).toHaveBeenCalledWith("2097.1");
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ code: "2097.1", status: "CANCELLED" });
  });
});
