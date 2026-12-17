import { beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted } from "../../../../../tests/support/bun-compat";

const { getServerSession, list } = hoisted(() => ({ getServerSession: vi.fn(), list: vi.fn() }));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/application/composition/areas", () => ({ areas: () => ({ list }) }));

import { GET } from "./route";

const request = () => new Request("http://localhost/api/gis/areas?version=2025.1&level=KABUPATEN");

describe("GET /api/gis/areas", () => {
  beforeEach(() => vi.resetAllMocks());

  test("tanpa session → 401 dan use case tidak dipanggil", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(list).not.toHaveBeenCalled();
  });

  test("actor internal valid → 200 lewat composition", async () => {
    getServerSession.mockResolvedValue({ user: { id: "user-1", role: "ENUMERATOR" } });
    list.mockResolvedValue({ data: [] });

    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(list).toHaveBeenCalledOnce();
  });
});
