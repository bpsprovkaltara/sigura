import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GIS_ENDPOINTS } from "@/shared/contracts/gis/endpoint-manifest";
import { PrismaService } from "../../services/gis/src/prisma/prisma.service";
import { ThematicService } from "../../services/gis/src/thematic/thematic.service";
import { useWebIntegrationDatabase } from "./web-database";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));

const code = "2098.1";
const otherCode = "2098.2";
const codes = [code, otherCode];
const columns = [{ key: "jumlah", label: "Jumlah", type: "number" }];
let prisma: PrismaService;
let gisPrisma: typeof import("@/infrastructure/database/gis-prisma").gisPrisma;
let get: typeof import("@/app/api/gis/thematic/datasets/route").GET;
let legacy: ThematicService;
let desaId: string;
let kabupatenId: string;

function request(query = "") {
  return new Request(`http://localhost${GIS_ENDPOINTS.thematicDatasets}${query}`);
}

async function cleanup() {
  await prisma.thematicDataset.deleteMany({ where: { version: { code: { in: codes } } } });
  await prisma.wilkerstatVersion.deleteMany({ where: { code: { in: codes } } });
}

beforeAll(async () => {
  prisma = new PrismaService({ datasources: { db: { url: useWebIntegrationDatabase() } } });
  vi.stubEnv("NEXTAUTH_SECRET", "thematic-integration-test");
  ({ gisPrisma } = await import("@/infrastructure/database/gis-prisma"));
  ({ GET: get } = await import("@/app/api/gis/thematic/datasets/route"));
  legacy = new ThematicService(prisma);
  await cleanup();

  const first = await prisma.wilkerstatVersion.create({ data: { code, year: 2098, semester: 1, status: "ARCHIVED" } });
  const second = await prisma.wilkerstatVersion.create({ data: { code: otherCode, year: 2098, semester: 2, status: "ARCHIVED" } });
  const base = { columns, createdById: "thematic-integration-user" };
  ({ id: desaId } = await prisma.thematicDataset.create({ data: {
    ...base, name: "Desa", versionId: first.id, level: "DESA", createdAt: new Date("2098-01-01"),
    rows: { create: [{ areaCode: "6501010001", data: { jumlah: 42 } }] },
  } }));
  ({ id: kabupatenId } = await prisma.thematicDataset.create({ data: {
    ...base, name: "Kabupaten", versionId: first.id, level: "KABUPATEN", createdAt: new Date("2098-01-02"),
  } }));
  await prisma.thematicDataset.create({ data: {
    ...base, name: "Desa semester 2", versionId: second.id, level: "DESA", createdAt: new Date("2098-07-01"),
  } });
});

afterAll(async () => {
  vi.unstubAllEnvs();
  try {
    if (prisma) await cleanup();
  } finally {
    await prisma?.$disconnect();
    if (gisPrisma) await gisPrisma().$disconnect();
  }
});

describe("GET /api/gis/thematic/datasets", () => {
  it("rejects a request without a session", async () => {
    getServerSession.mockResolvedValue(null);
    const response = await get(request(`?version=${code}`));
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: "UNAUTHORIZED" });
  });

  it("does not filter by level when the query supplies more than one value", async () => {
    getServerSession.mockResolvedValue({ user: { id: "thematic-integration-user", role: "ENUMERATOR" } });
    const response = await get(request(`?version=${code}&level=DESA&level=KABUPATEN`));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(JSON.parse(JSON.stringify(await legacy.listDatasets(code))));
  });

  it("preserves the Nest list payload and filters for a signed-in non-admin", async () => {
    getServerSession.mockResolvedValue({ user: { id: "thematic-integration-user", role: "ENUMERATOR" } });
    for (const [level, expectedIds] of [
      [undefined, [kabupatenId, desaId]],
      ["DESA", [desaId]],
      ["invalid", [kabupatenId, desaId]],
      [" DESA ", [kabupatenId, desaId]],
    ] as const) {
      const query = new URLSearchParams({ version: code });
      if (level !== undefined) query.set("level", level);
      const response = await get(request(`?${query}`));
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data).toEqual(JSON.parse(JSON.stringify(await legacy.listDatasets(code, level))));
      expect(data.map((dataset: { id: string }) => dataset.id)).toEqual(expectedIds);
      expect(data).toContainEqual(expect.objectContaining({
        id: desaId, columns, version: { code, status: "ARCHIVED" }, _count: { rows: 1 },
      }));
    }
  });
});
