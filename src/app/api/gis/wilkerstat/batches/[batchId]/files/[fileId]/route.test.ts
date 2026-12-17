import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";

const { getServerSession, downloadSourceFile } = hoisted(() => ({
  getServerSession: vi.fn(),
  downloadSourceFile: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/wilkerstat", () => ({
  wilkerstat: () => ({ downloadSourceFile }),
}));

import { GET } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const enumerator = { user: { id: "user-2", role: "ENUMERATOR" } };
const context = { params: Promise.resolve({ batchId: "batch-1", fileId: "file-1" }) };
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function request() {
  return new Request("http://localhost/api/gis/wilkerstat/batches/batch-1/files/file-1");
}

describe("GET /api/gis/wilkerstat/batches/:batchId/files/:fileId", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    downloadSourceFile.mockResolvedValue({
      bytes: new Uint8Array([80, 75]),
      mimeType: XLSX_MIME,
      fileName: "mfd_2098_1_65.xlsx",
    });
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await GET(request(), context);

    expect(response.status).toBe(401);
    expect(downloadSourceFile).not.toHaveBeenCalled();
  });

  test("enumerator → 403", async () => {
    getServerSession.mockResolvedValue(enumerator);

    const response = await GET(request(), context);

    expect(response.status).toBe(403);
    expect(downloadSourceFile).not.toHaveBeenCalled();
  });

  test("file tidak ada → 404", async () => {
    downloadSourceFile.mockRejectedValue(new AppError("NOT_FOUND", "File sumber tidak ditemukan"));

    const response = await GET(request(), context);

    expect(response.status).toBe(404);
  });

  test("batch disupersede → 410", async () => {
    downloadSourceFile.mockRejectedValue(
      new AppError("GONE", "File sumber batch ini sudah dikosongkan setelah disupersede — metadata tetap tersimpan"),
    );

    const response = await GET(request(), context);

    expect(response.status).toBe(410);
  });

  test("admin → unduhan dengan nama file sistem", async () => {
    const response = await GET(request(), context);

    expect(downloadSourceFile).toHaveBeenCalledWith("batch-1", "file-1");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("spreadsheetml");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="mfd_2098_1_65.xlsx"');
    expect(Buffer.from(await response.arrayBuffer())).toEqual(Buffer.from([80, 75]));
  });
});
