import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";

const { getServerSession, importMaster, listMasterRows } = hoisted(() => ({
  getServerSession: vi.fn(),
  importMaster: vi.fn(),
  listMasterRows: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/wilkerstat", () => ({
  wilkerstat: () => ({ importMaster, listMasterRows }),
}));

import { GET, POST } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const enumerator = { user: { id: "user-2", role: "ENUMERATOR" } };
const supervisor = { user: { id: "user-3", role: "SUPERVISOR" } };
const OVERSIZE = String(20 * 1024 * 1024 + 1);
const context = { params: Promise.resolve({ code: "2098.1", dataset: "mfd" }) };
const imported = { batchId: "batch-1", versionCode: "2098.1", dataset: "MFD", rowCount: 5, stats: { rowCount: 5 } };

function headersRequest(headers: HeadersInit) {
  return new Request("http://localhost/api/gis/wilkerstat/versions/2098.1/masters/mfd", {
    method: "POST",
    headers,
  });
}

function multipartRequest() {
  const body = new FormData();
  body.set("file", new File([new Uint8Array([80, 75])], "mfd.xlsx"));
  return new Request("http://localhost/api/gis/wilkerstat/versions/2098.1/masters/mfd", { method: "POST", body });
}

describe("POST /api/gis/wilkerstat/versions/:code/masters/:dataset", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    importMaster.mockResolvedValue(imported);
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401, badan dan use case tidak dibaca", async () => {
    getServerSession.mockResolvedValue(null);
    const request = headersRequest({
      "content-type": "multipart/form-data; boundary=x",
      "content-length": OVERSIZE,
    });
    const formData = vi.spyOn(request, "formData");

    const response = await POST(request, context);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "UNAUTHORIZED", message: "Session internal tidak valid" });
    expect(formData).not.toHaveBeenCalled();
    expect(importMaster).not.toHaveBeenCalled();
  });

  test("secret kosong → 401, session tidak dibaca", async () => {
    stubEnv("NEXTAUTH_SECRET", "");
    const request = headersRequest({ "content-type": "multipart/form-data; boundary=x" });
    const formData = vi.spyOn(request, "formData");

    const response = await POST(request, context);

    expect(response.status).toBe(401);
    expect(getServerSession).not.toHaveBeenCalled();
    expect(formData).not.toHaveBeenCalled();
    expect(importMaster).not.toHaveBeenCalled();
  });

  test("enumerator → 403, badan tidak dibaca", async () => {
    getServerSession.mockResolvedValue(enumerator);
    const request = headersRequest({
      "content-type": "application/json",
      "content-length": OVERSIZE,
    });
    const formData = vi.spyOn(request, "formData");

    const response = await POST(request, context);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "FORBIDDEN", message: "Operasi ini membutuhkan ADMIN" });
    expect(formData).not.toHaveBeenCalled();
    expect(importMaster).not.toHaveBeenCalled();
  });

  test("supervisor → 403", async () => {
    getServerSession.mockResolvedValue(supervisor);

    const response = await POST(multipartRequest(), context);

    expect(response.status).toBe(403);
    expect(importMaster).not.toHaveBeenCalled();
  });

  test("Content-Length > 20MB → 413 sebelum formData", async () => {
    const request = headersRequest({
      "content-type": "multipart/form-data; boundary=x",
      "content-length": OVERSIZE,
    });
    const formData = vi.spyOn(request, "formData");

    const response = await POST(request, context);

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "PAYLOAD_TOO_LARGE", message: "Unggahan melebihi 20MB" });
    expect(formData).not.toHaveBeenCalled();
    expect(importMaster).not.toHaveBeenCalled();
  });

  test("Content-Type bukan multipart → 400 sebelum formData", async () => {
    const request = headersRequest({ "content-type": "application/json", "content-length": "2" });
    const formData = vi.spyOn(request, "formData");

    const response = await POST(request, context);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "VALIDATION",
      message: "Content-Type harus multipart/form-data",
    });
    expect(formData).not.toHaveBeenCalled();
    expect(importMaster).not.toHaveBeenCalled();
  });

  test("bagian multipart ekstra → 400, use case tidak dipanggil", async () => {
    const extraField = new FormData();
    extraField.set("file", new File([new Uint8Array([80, 75])], "mfd.xlsx"));
    extraField.set("note", "abaikan");
    const extraFile = new FormData();
    extraFile.set("file", new File([new Uint8Array([80, 75])], "mfd.xlsx"));
    extraFile.append("other", new File([new Uint8Array([80, 75])], "lain.xlsx"));

    for (const body of [extraField, extraFile]) {
      importMaster.mockClear();
      const response = await POST(
        new Request("http://localhost/api/gis/wilkerstat/versions/2098.1/masters/mfd", { method: "POST", body }),
        context,
      );
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "VALIDATION",
        message: "Unggahan master hanya menerima satu file",
      });
      expect(importMaster).not.toHaveBeenCalled();
    }
  });

  test("admin + multipart → impor 201 dengan actor id dari session", async () => {
    const response = await POST(multipartRequest(), context);

    expect(response.status).toBe(201);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(importMaster).toHaveBeenCalledWith(
      "2098.1",
      "mfd",
      expect.objectContaining({ originalname: "mfd.xlsx", buffer: expect.any(Buffer) }),
      "user-1",
    );
    expect(await response.json()).toMatchObject({ batchId: "batch-1", rowCount: 5 });
  });

  test("file hash yang sudah diterapkan → 200 alreadyApplied", async () => {
    importMaster.mockResolvedValue({ ...imported, alreadyApplied: true });

    const response = await POST(multipartRequest(), context);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ alreadyApplied: true, batchId: "batch-1" });
  });

  test("impor concurrent → 409", async () => {
    importMaster.mockRejectedValue(
      new AppError("CONFLICT", "Import Master File Desa lain sedang berjalan untuk versi ini — coba lagi"),
    );

    const response = await POST(multipartRequest(), context);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "CONFLICT",
      message: "Import Master File Desa lain sedang berjalan untuk versi ini — coba lagi",
    });
  });
});

describe("GET /api/gis/wilkerstat/versions/:code/masters/:dataset", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    listMasterRows.mockResolvedValue({ batchId: "batch-1", dataset: "MFD", page: 1, pageSize: 50, total: 0, rows: [] });
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await GET(new Request("http://localhost/api/gis/wilkerstat/versions/2098.1/masters/mfd"), context);

    expect(response.status).toBe(401);
    expect(listMasterRows).not.toHaveBeenCalled();
  });

  test("enumerator → 403", async () => {
    getServerSession.mockResolvedValue(enumerator);

    const response = await GET(new Request("http://localhost/api/gis/wilkerstat/versions/2098.1/masters/mfd"), context);

    expect(response.status).toBe(403);
    expect(listMasterRows).not.toHaveBeenCalled();
  });

  test("slot belum diimpor → 404", async () => {
    listMasterRows.mockRejectedValue(new AppError("NOT_FOUND", "Belum ada data MFD untuk versi 2098.1"));

    const response = await GET(new Request("http://localhost/api/gis/wilkerstat/versions/2098.1/masters/mfd"), context);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "NOT_FOUND", message: "Belum ada data MFD untuk versi 2098.1" });
  });

  test("admin → baris master, query diteruskan, Cache-Control no-store", async () => {
    const response = await GET(
      new Request("http://localhost/api/gis/wilkerstat/versions/2098.1/masters/mfd?page=2&pageSize=10&q=desa&kdkab=6501"),
      context,
    );

    expect(listMasterRows).toHaveBeenCalledWith("2098.1", "mfd", {
      page: 2,
      pageSize: 10,
      q: "desa",
      kdkab: "6501",
      kdkec: undefined,
      kddesa: undefined,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ batchId: "batch-1", total: 0 });
  });
});
