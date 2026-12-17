import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../../../../../tests/support/bun-compat";

const { getServerSession, updateDataset, deleteDataset } = hoisted(() => ({
  getServerSession: vi.fn(),
  updateDataset: vi.fn(),
  deleteDataset: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/thematic", () => ({ thematic: () => ({ updateDataset, deleteDataset }) }));

import { DELETE, PATCH } from "./route";

const admin = { user: { id: "user-1", role: "ADMIN" } };
const enumerator = { user: { id: "user-2", role: "ENUMERATOR" } };
const context = { params: Promise.resolve({ id: "dataset-1" }) };

function patchRequest(body: unknown = { name: "Baru" }) {
  return new Request("http://localhost/api/gis/thematic/datasets/dataset-1", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function deleteRequest() {
  return new Request("http://localhost/api/gis/thematic/datasets/dataset-1", { method: "DELETE" });
}

describe("PATCH /api/gis/thematic/datasets/:id", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    updateDataset.mockResolvedValue({ id: "dataset-1", name: "Baru" });
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401", async () => {
    getServerSession.mockResolvedValue(null);
    const request = patchRequest();
    const json = vi.spyOn(request, "json");

    const response = await PATCH(request, context);

    expect(response.status).toBe(401);
    expect(json).not.toHaveBeenCalled();
    expect(updateDataset).not.toHaveBeenCalled();
  });

  test("enumerator → 403", async () => {
    getServerSession.mockResolvedValue(enumerator);

    const response = await PATCH(patchRequest(), context);

    expect(response.status).toBe(403);
    expect(updateDataset).not.toHaveBeenCalled();
  });

  test("admin → update metadata", async () => {
    const response = await PATCH(patchRequest({ name: "Baru", source: "BPS" }), context);

    expect(updateDataset).toHaveBeenCalledWith("dataset-1", { name: "Baru", source: "BPS" });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ id: "dataset-1", name: "Baru" });
  });
});

describe("DELETE /api/gis/thematic/datasets/:id", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubEnv("NEXTAUTH_SECRET", "test-secret");
    stubEnv("AUTH_SECRET", undefined);
    getServerSession.mockResolvedValue(admin);
    deleteDataset.mockResolvedValue({ ok: true });
  });

  afterEach(() => unstubAllEnvs());

  test("tanpa session → 401", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await DELETE(deleteRequest(), context);

    expect(response.status).toBe(401);
    expect(deleteDataset).not.toHaveBeenCalled();
  });

  test("enumerator → 403", async () => {
    getServerSession.mockResolvedValue(enumerator);

    const response = await DELETE(deleteRequest(), context);

    expect(response.status).toBe(403);
    expect(deleteDataset).not.toHaveBeenCalled();
  });

  test("admin → hapus dataset", async () => {
    const response = await DELETE(deleteRequest(), context);

    expect(deleteDataset).toHaveBeenCalledWith("dataset-1");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });
});
