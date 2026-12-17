import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../tests/support/bun-compat";

const { getServerSession, createVersion } = hoisted(() => ({
  getServerSession: vi.fn(),
  createVersion: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/wilkerstat", () => ({ wilkerstat: () => ({ createVersion }) }));

import { POST } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const enumerator = { user: { id: "user-2", role: "ENUMERATOR" } };
const supervisor = { user: { id: "user-3", role: "SUPERVISOR" } };
const created = {
  id: "ver-1",
  code: "2025.2",
  year: 2025,
  semester: 2,
  status: "DRAFT",
  legacy: false,
  importedAt: null,
};

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/gis/wilkerstat/versions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/gis/wilkerstat/versions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    createVersion.mockResolvedValue(created);
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401, badan tidak dibaca", async () => {
    getServerSession.mockResolvedValue(null);
    const request = jsonRequest({ code: "2025.2" });
    const json = vi.spyOn(request, "json");

    const response = await POST(request);

    expect(response.status).toBe(401);
    expect(json).not.toHaveBeenCalled();
    expect(createVersion).not.toHaveBeenCalled();
  });

  test("enumerator → 403, badan tidak dibaca", async () => {
    getServerSession.mockResolvedValue(enumerator);
    const request = jsonRequest({ code: "2025.2" });
    const json = vi.spyOn(request, "json");

    const response = await POST(request);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "FORBIDDEN", message: "Operasi ini membutuhkan ADMIN" });
    expect(json).not.toHaveBeenCalled();
    expect(createVersion).not.toHaveBeenCalled();
  });

  test("supervisor → 403", async () => {
    getServerSession.mockResolvedValue(supervisor);

    const response = await POST(jsonRequest({ code: "2025.2" }));

    expect(response.status).toBe(403);
    expect(createVersion).not.toHaveBeenCalled();
  });

  test("kode semester 3 → 400 seperti Nest DTO", async () => {
    const response = await POST(jsonRequest({ code: "2025.3" }));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "VALIDATION" });
    expect(createVersion).not.toHaveBeenCalled();
  });

  test("admin + YYYY_S → 201 draft", async () => {
    const response = await POST(jsonRequest({ code: "2025_2" }));

    expect(createVersion).toHaveBeenCalledWith("2025_2");
    expect(response.status).toBe(201);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ code: "2025.2", status: "DRAFT" });
  });
});
