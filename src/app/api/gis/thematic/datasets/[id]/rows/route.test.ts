import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";

const { getServerSession, datasetRows } = hoisted(() => ({
  getServerSession: vi.fn(),
  datasetRows: vi.fn(),
}));

// Batas NextAuth dan komposisi thematic yang di-mock; guard, parser, dan withErrorMapping asli.
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/thematic", () => ({ thematic: () => ({ datasetRows }) }));

import { GET } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const rows = [
  { areaCode: "6501001", name: "Desa A", data: { jumlah: 10 } },
  { areaCode: "6501002", name: "Desa B", data: { jumlah: 20 } },
];
const context = { params: Promise.resolve({ id: "dataset-1" }) };

function request(search = "") {
  return new Request(`http://localhost/api/gis/thematic/datasets/dataset-1/rows${search}`);
}

describe("GET /api/gis/thematic/datasets/:id/rows", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    datasetRows.mockResolvedValue(rows);
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401, use case tidak dipanggil", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await GET(request(), context);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "UNAUTHORIZED", message: "Session internal tidak valid" });
    expect(datasetRows).not.toHaveBeenCalled();
  });

  test("session valid → 200 dengan baris dataset, :id dan ?parent= diteruskan, tanpa cache", async () => {
    const response = await GET(request("?parent=650100"), context);

    expect(datasetRows).toHaveBeenCalledWith({ datasetId: "dataset-1", parentCode: "650100" });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(rows);
  });

  test("tanpa ?parent= → parentCode undefined", async () => {
    await GET(request(), context);

    expect(datasetRows).toHaveBeenCalledWith({ datasetId: "dataset-1", parentCode: undefined });
  });

  test("dataset tak dikenal dari use case → 404 dengan envelope", async () => {
    datasetRows.mockRejectedValue(new AppError("NOT_FOUND", "Dataset tidak ditemukan"));

    const response = await GET(request(), context);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "NOT_FOUND", message: "Dataset tidak ditemukan" });
  });

  test("?parent= berulang → 400 dari parser, use case tidak dipanggil", async () => {
    const response = await GET(request("?parent=650100&parent=650200"), context);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "VALIDATION", message: "Query param 'parent' hanya boleh dikirim sekali" });
    expect(datasetRows).not.toHaveBeenCalled();
  });
});
