import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";

const { getServerSession, buildTemplate } = hoisted(() => ({
  getServerSession: vi.fn(),
  buildTemplate: vi.fn(),
}));

// Batas NextAuth dan komposisi thematic yang di-mock; guard, parser, dan withErrorMapping asli.
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/thematic", () => ({ thematic: () => ({ buildTemplate }) }));

import { GET } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const xlsxBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x01, 0x02]);
const template = {
  filename: "template-tematik-desa-6501.xlsx",
  contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  buffer: Buffer.from(xlsxBytes),
};

function request(search = "") {
  return new Request(`http://localhost/api/gis/thematic/template${search}`);
}

describe("GET /api/gis/thematic/template", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    buildTemplate.mockResolvedValue(template);
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401, template tidak dibangun", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await GET(request("?version=2026.1&level=DESA"));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "UNAUTHORIZED", message: "Session internal tidak valid" });
    expect(buildTemplate).not.toHaveBeenCalled();
  });

  test("secret kosong → 401 lewat handler, session tidak dibaca", async () => {
    stubEnv("NEXTAUTH_SECRET", "");

    const response = await GET(request("?version=2026.1&level=DESA"));

    expect(response.status).toBe(401);
    expect(getServerSession).not.toHaveBeenCalled();
    expect(buildTemplate).not.toHaveBeenCalled();
  });

  test("session valid → unduhan xlsx dengan header seperti Nest, tanpa cache", async () => {
    const response = await GET(request("?version=2026.1&level=DESA&parent=6501"));

    expect(buildTemplate).toHaveBeenCalledWith({ versionCode: "2026.1", level: "DESA", parentCode: "6501" });
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(template.contentType);
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="template-tematik-desa-6501.xlsx"');
    expect(response.headers.get("Content-Length")).toBe(String(xlsxBytes.length));
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(xlsxBytes);
  });

  test("level tidak valid → 400 dari parser, template tidak dibangun", async () => {
    const response = await GET(request("?version=2026.1&level=kampung"));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "VALIDATION", message: "Level tidak valid: kampung" });
    expect(buildTemplate).not.toHaveBeenCalled();
  });

  test("parent dengan kutip/CRLF → 400, template tidak dibangun", async () => {
    const response = await GET(request("?version=2026.1&level=DESA&parent=6501%22%0d%0a"));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "VALIDATION", message: "Query param 'parent' tidak valid" });
    expect(buildTemplate).not.toHaveBeenCalled();
  });

  test("versi tak dikenal dari use case → 404 dengan envelope", async () => {
    buildTemplate.mockRejectedValue(new AppError("NOT_FOUND", "Versi 1999.1 tidak ditemukan"));

    const response = await GET(request("?version=1999.1&level=DESA"));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "NOT_FOUND", message: "Versi 1999.1 tidak ditemukan" });
  });
});
