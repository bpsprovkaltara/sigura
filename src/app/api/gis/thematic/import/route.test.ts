import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../tests/support/bun-compat";

const { getServerSession, dryRun } = hoisted(() => ({
  getServerSession: vi.fn(),
  dryRun: vi.fn(),
}));

// Batas NextAuth dan komposisi thematic yang di-mock; guard, unggahan, dan withErrorMapping asli.
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/thematic", () => ({ thematic: () => ({ dryRun }) }));

import { POST } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const enumerator = { user: { id: "user-2", role: "ENUMERATOR" } };
const supervisor = { user: { id: "user-3", role: "SUPERVISOR" } };
const OVERSIZE = String(20 * 1024 * 1024 + 1);

function headersRequest(headers: HeadersInit) {
  return new Request("http://localhost/api/gis/thematic/import", { method: "POST", headers });
}

function multipartRequest(version = "2026.1") {
  const body = new FormData();
  body.set("file", new File([new Uint8Array([80, 75])], "data.xlsx"));
  body.set("version", version);
  return new Request("http://localhost/api/gis/thematic/import", { method: "POST", body });
}

describe("POST /api/gis/thematic/import", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    dryRun.mockResolvedValue({
      importId: "import-1",
      rowCount: 1,
      columns: [],
      suggestedJoinColumn: "kode",
      preview: [],
      unmatchedCodes: [],
    });
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401, badan dan use case tidak dibaca", async () => {
    getServerSession.mockResolvedValue(null);
    const request = headersRequest({
      "content-type": "multipart/form-data; boundary=x",
      "content-length": OVERSIZE,
    });
    const formData = vi.spyOn(request, "formData");

    const response = await POST(request);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "UNAUTHORIZED", message: "Session internal tidak valid" });
    expect(formData).not.toHaveBeenCalled();
    expect(dryRun).not.toHaveBeenCalled();
  });

  test("secret kosong → 401, session tidak dibaca", async () => {
    stubEnv("NEXTAUTH_SECRET", "");
    const request = headersRequest({ "content-type": "multipart/form-data; boundary=x" });
    const formData = vi.spyOn(request, "formData");

    const response = await POST(request);

    expect(response.status).toBe(401);
    expect(getServerSession).not.toHaveBeenCalled();
    expect(formData).not.toHaveBeenCalled();
    expect(dryRun).not.toHaveBeenCalled();
  });

  test("enumerator → 403, badan tidak dibaca", async () => {
    getServerSession.mockResolvedValue(enumerator);
    const request = headersRequest({
      "content-type": "application/json",
      "content-length": OVERSIZE,
    });
    const formData = vi.spyOn(request, "formData");

    const response = await POST(request);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "FORBIDDEN", message: "Operasi ini membutuhkan ADMIN" });
    expect(formData).not.toHaveBeenCalled();
    expect(dryRun).not.toHaveBeenCalled();
  });

  test("supervisor → 403", async () => {
    getServerSession.mockResolvedValue(supervisor);

    const response = await POST(multipartRequest());

    expect(response.status).toBe(403);
    expect(dryRun).not.toHaveBeenCalled();
  });

  test("Content-Length > 20MB → 413 sebelum formData", async () => {
    const request = headersRequest({
      "content-type": "multipart/form-data; boundary=x",
      "content-length": OVERSIZE,
    });
    const formData = vi.spyOn(request, "formData");

    const response = await POST(request);

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "PAYLOAD_TOO_LARGE", message: "Unggahan melebihi 20MB" });
    expect(formData).not.toHaveBeenCalled();
    expect(dryRun).not.toHaveBeenCalled();
  });

  test("Content-Type bukan multipart → 400 sebelum formData", async () => {
    const request = headersRequest({ "content-type": "application/json", "content-length": "2" });
    const formData = vi.spyOn(request, "formData");

    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "VALIDATION",
      message: "Content-Type harus multipart/form-data",
    });
    expect(formData).not.toHaveBeenCalled();
    expect(dryRun).not.toHaveBeenCalled();
  });

  test("admin + multipart → dry-run dengan buffer dan version", async () => {
    const response = await POST(multipartRequest("2026.1"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(dryRun).toHaveBeenCalledWith(expect.any(Buffer), "2026.1");
    expect(await response.json()).toMatchObject({ importId: "import-1", rowCount: 1 });
  });
});
