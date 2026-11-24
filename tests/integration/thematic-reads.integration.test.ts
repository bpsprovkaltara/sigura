import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GIS_ENDPOINTS } from "@/shared/contracts/gis/endpoint-manifest";
import { PrismaService } from "../../services/gis/src/prisma/prisma.service";
import { ThematicService } from "../../services/gis/src/thematic/thematic.service";
import { useWebIntegrationDatabase } from "./web-database";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));

const code = "2097.3";
const enumerator = { user: { id: "thematic-reads-integration-user", role: "ENUMERATOR" } };
const columns = [{ key: "jumlah", label: "Jumlah", type: "number" }];
let prisma: PrismaService;
let gisPrisma: typeof import("@/infrastructure/database/gis-prisma").gisPrisma;
let template: typeof import("@/app/api/gis/thematic/template/route").GET;
let rows: typeof import("@/app/api/gis/thematic/datasets/[id]/rows/route").GET;
let choropleth: typeof import("@/app/api/gis/thematic/datasets/[id]/choropleth/route").GET;
let masterColumns: typeof import("@/app/api/gis/thematic/master/columns/route").GET;
let masterChoropleth: typeof import("@/app/api/gis/thematic/master/choropleth/route").GET;
let legacy: ThematicService;
let desaDatasetId: string;

const json = <T>(value: T) => JSON.parse(JSON.stringify(value)) as T;

async function expectLegacyError(run: () => Promise<unknown> | unknown, status: number, message: string) {
  try {
    await run();
  } catch (error) {
    expect(error).toMatchObject({ status, response: { message } });
    return;
  }
  expect.fail(`expected Nest HttpException ${status}`);
}

async function cleanup() {
  await prisma.thematicDataset.deleteMany({ where: { version: { code } } });
  await prisma.area.deleteMany({ where: { version: { code } } });
  await prisma.wilkerstatVersion.deleteMany({ where: { code } });
}

async function expectHttpError(response: Response, status: number, code: string, message: string) {
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ error: code, message });
}

beforeAll(async () => {
  prisma = new PrismaService({ datasources: { db: { url: useWebIntegrationDatabase() } } });
  vi.stubEnv("NEXTAUTH_SECRET", "thematic-reads-integration-test");
  ({ gisPrisma } = await import("@/infrastructure/database/gis-prisma"));
  ({ GET: template } = await import("@/app/api/gis/thematic/template/route"));
  ({ GET: rows } = await import("@/app/api/gis/thematic/datasets/[id]/rows/route"));
  ({ GET: choropleth } = await import("@/app/api/gis/thematic/datasets/[id]/choropleth/route"));
  ({ GET: masterColumns } = await import("@/app/api/gis/thematic/master/columns/route"));
  ({ GET: masterChoropleth } = await import("@/app/api/gis/thematic/master/choropleth/route"));
  legacy = new ThematicService(prisma);
  getServerSession.mockResolvedValue(enumerator);
  await cleanup();

  const version = await prisma.wilkerstatVersion.create({ data: { code, year: 2097, semester: 1, status: "ARCHIVED" } });
  await prisma.area.createMany({
    data: [
      { versionId: version.id, level: "DESA", code: "6501000001", parentCode: "6501000", name: "Desa A", attrs: { klas: "Swadaya", status_desa: "Perkotaan" } },
      { versionId: version.id, level: "DESA", code: "6501000002", parentCode: "6501000", name: "Desa B", attrs: { klas: "Swasembada" } },
      { versionId: version.id, level: "DESA", code: "6501000003", parentCode: "6501000", name: "Desa C", attrs: { klas: "Swadaya" } },
      { versionId: version.id, level: "DESA", code: "6502000001", parentCode: "6502000", name: "Desa D", attrs: { klas: null } },
      { versionId: version.id, level: "SLS", code: "6501000001001", parentCode: "6501000001", name: "SLS 1", attrs: { luas: 12.5, jenis: "P" } },
      { versionId: version.id, level: "SLS", code: "6501000001002", parentCode: "6501000001", name: "SLS 2", attrs: { luas: "30" } },
      { versionId: version.id, level: "SLS", code: "6501000001003", parentCode: "6501000001", name: "SLS 3", attrs: { luas: null, jenis: "L" } },
    ],
  });
  ({ id: desaDatasetId } = await prisma.thematicDataset.create({
    data: {
      name: "Desa",
      columns,
      createdById: enumerator.user.id,
      versionId: version.id,
      level: "DESA",
      rows: {
        create: [
          { areaCode: "6501000001", data: { jumlah: 10, keterangan: "-" } },
          { areaCode: "6501000002", data: { jumlah: "20" } },
          { areaCode: "6501000003", data: { jumlah: null } },
          { areaCode: "9999999999", data: { jumlah: 5 } },
        ],
      },
    },
  }));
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

describe("GET /api/gis/thematic/template", () => {
  const request = (query: string) => new Request(`http://localhost${GIS_ENDPOINTS.thematicTemplate}${query}`);

  it("rejects a request without a session", async () => {
    getServerSession.mockResolvedValueOnce(null);
    const response = await template(request(`?version=${code}&level=DESA`));
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: "UNAUTHORIZED" });
  });

  it("serves the byte-identical workbook and Nest download headers for a signed-in non-admin", async () => {
    for (const parent of [undefined, "6502000"]) {
      const query = new URLSearchParams({ version: code, level: "DESA", ...(parent ? { parent } : {}) });
      const response = await template(request(`?${query}`));
      const expected = await legacy.buildTemplate(code, "DESA", parent);

      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      expect(response.headers.get("Content-Disposition")).toBe(`attachment; filename="${expected.filename}"`);
      expect(Buffer.from(await response.arrayBuffer()).equals(expected.buffer)).toBe(true);
    }
  });

  it("keeps the Nest error status and message for an unknown version, an invalid level, and an empty scope", async () => {
    await expectHttpError(await template(request(`?version=2097.9&level=DESA`)), 404, "NOT_FOUND", "Versi 2097.9 tidak ditemukan");
    await expectLegacyError(() => legacy.buildTemplate("2097.9", "DESA"), 404, "Versi 2097.9 tidak ditemukan");

    await expectHttpError(await template(request(`?version=${code}&level=kampung`)), 400, "VALIDATION", "Level tidak valid: kampung");
    await expectLegacyError(() => legacy.buildTemplate(code, "kampung"), 400, "Level tidak valid: kampung");

    await expectHttpError(
      await template(request(`?version=${code}&level=DESA&parent=0000`)),
      400,
      "VALIDATION",
      "Tidak ada wilayah yang cocok dengan versi/level/cakupan ini",
    );
    await expectLegacyError(
      () => legacy.buildTemplate(code, "DESA", "0000"),
      400,
      "Tidak ada wilayah yang cocok dengan versi/level/cakupan ini",
    );
  });
});

describe("GET /api/gis/thematic/datasets/:id/rows", () => {
  const request = (query = "") => new Request(`http://localhost${GIS_ENDPOINTS.thematicDatasets}/${desaDatasetId}/rows${query}`);
  const context = () => ({ params: Promise.resolve({ id: desaDatasetId }) });

  it("rejects a request without a session", async () => {
    getServerSession.mockResolvedValueOnce(null);
    const response = await rows(request(), context());
    expect(response.status).toBe(401);
  });

  it("preserves the Nest rows payload, with and without ?parent=", async () => {
    for (const parent of [undefined, "6501000"]) {
      const query = parent ? `?parent=${parent}` : "";
      const response = await rows(request(query), context());
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(json(await legacy.datasetRows(desaDatasetId, parent)));
    }
    const all = await (await rows(request(), context())).json();
    expect(all.find((row: { areaCode: string }) => row.areaCode === "9999999999")).toMatchObject({ name: "9999999999" });
    expect(await (await rows(request("?parent=6501000"), context())).json()).toHaveLength(3);
  });

  it("keeps the Nest 404 for an unknown dataset", async () => {
    const missing = { params: Promise.resolve({ id: "unknown-dataset" }) };
    await expectHttpError(
      await rows(new Request("http://localhost/api/gis/thematic/datasets/unknown-dataset/rows"), missing),
      404,
      "NOT_FOUND",
      "Dataset tidak ditemukan",
    );
    await expectLegacyError(() => legacy.datasetRows("unknown-dataset"), 404, "Dataset tidak ditemukan");
  });
});

describe("GET /api/gis/thematic/datasets/:id/choropleth", () => {
  const request = (query: string) => new Request(`http://localhost${GIS_ENDPOINTS.thematicDatasets}/${desaDatasetId}/choropleth${query}`);
  const context = () => ({ params: Promise.resolve({ id: desaDatasetId }) });

  it("preserves the Nest values and quantile breaks", async () => {
    const response = await choropleth(request("?column=jumlah"), context());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(json(await legacy.choropleth(desaDatasetId, "jumlah")));
  });

  it("keeps the Nest 400 for a missing column and for a column without numeric values", async () => {
    await expectHttpError(await choropleth(request(""), context()), 400, "VALIDATION", "Query param 'column' wajib diisi");
    await expectLegacyError(() => legacy.choropleth(desaDatasetId, ""), 400, "Query param 'column' wajib diisi");

    await expectHttpError(await choropleth(request("?column=keterangan"), context()), 400, "VALIDATION", "Tidak ada nilai numerik untuk kolom ini");
    await expectLegacyError(() => legacy.choropleth(desaDatasetId, "keterangan"), 400, "Tidak ada nilai numerik untuk kolom ini");
  });

  it("keeps the Nest 404 for an unknown dataset", async () => {
    const missing = { params: Promise.resolve({ id: "unknown-dataset" }) };
    await expectHttpError(
      await choropleth(
        new Request("http://localhost/api/gis/thematic/datasets/unknown-dataset/choropleth?column=jumlah"),
        missing,
      ),
      404,
      "NOT_FOUND",
      "Dataset tidak ditemukan",
    );
    await expectLegacyError(() => legacy.choropleth("unknown-dataset", "jumlah"), 404, "Dataset tidak ditemukan");
  });
});

describe("GET /api/gis/thematic/master/columns", () => {
  const request = (level: string) => new Request(`http://localhost${GIS_ENDPOINTS.thematicMasterColumns}?level=${level}`);

  it("mirrors MASTER_COLUMNS from the Nest service for every level", async () => {
    for (const level of ["DESA", "SLS", "SUB_SLS", "PROVINSI"]) {
      const response = await masterColumns(request(level));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(json(legacy.masterColumns(level)));
    }
  });

  it("keeps the Nest 400 for an invalid level", async () => {
    await expectHttpError(await masterColumns(request("kampung")), 400, "VALIDATION", "Level tidak valid: kampung");
    await expectLegacyError(() => legacy.masterColumns("kampung"), 400, "Level tidak valid: kampung");
  });
});

describe("GET /api/gis/thematic/master/choropleth", () => {
  const request = (query: string) => new Request(`http://localhost${GIS_ENDPOINTS.thematicMasterChoropleth}${query}`);

  it("preserves the Nest numeric and categorical payloads, with and without ?parent=", async () => {
    const cases = [
      { level: "SLS", column: "luas", parent: undefined },
      { level: "SLS", column: "luas", parent: "6501000001" },
      { level: "DESA", column: "klas", parent: undefined },
      { level: "DESA", column: "status_desa", parent: "6501000" },
    ] as const;
    for (const { level, column, parent } of cases) {
      const query = new URLSearchParams({ version: code, level, column, ...(parent ? { parent } : {}) });
      const response = await masterChoropleth(request(`?${query}`));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(json(await legacy.masterChoropleth(code, level, column, parent)));
    }
  });

  it("keeps the Nest 404 for an unknown version and the Nest 400 for an unavailable column", async () => {
    await expectHttpError(
      await masterChoropleth(request(`?version=2097.9&level=DESA&column=klas`)),
      404,
      "NOT_FOUND",
      "Versi 2097.9 tidak ditemukan",
    );
    await expectLegacyError(() => legacy.masterChoropleth("2097.9", "DESA", "klas"), 404, "Versi 2097.9 tidak ditemukan");

    await expectHttpError(
      await masterChoropleth(request(`?version=${code}&level=DESA&column=luas`)),
      400,
      "VALIDATION",
      "Kolom luas tidak tersedia untuk level DESA",
    );
    await expectLegacyError(() => legacy.masterChoropleth(code, "DESA", "luas"), 400, "Kolom luas tidak tersedia untuk level DESA");
  });
});
