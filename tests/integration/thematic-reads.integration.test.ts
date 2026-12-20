import * as XLSX from "xlsx";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../support/bun-compat";
import { GIS_ENDPOINTS } from "@/shared/contracts/gis/endpoint-manifest";
import { useWebIntegrationDatabase } from "./web-database";

const { getServerSession } = hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));

const code = "2097.3";
const enumerator = { user: { id: "thematic-reads-integration-user", role: "ENUMERATOR" } };
const columns = [{ key: "jumlah", label: "Jumlah", type: "number" }];
let prisma: PrismaClient;
let gisPrisma: typeof import("@/infrastructure/database/gis-prisma").gisPrisma;
let template: typeof import("@/app/api/gis/thematic/template/route").GET;
let rows: typeof import("@/app/api/gis/thematic/datasets/[id]/rows/route").GET;
let choropleth: typeof import("@/app/api/gis/thematic/datasets/[id]/choropleth/route").GET;
let masterColumns: typeof import("@/app/api/gis/thematic/master/columns/route").GET;
let masterChoropleth: typeof import("@/app/api/gis/thematic/master/choropleth/route").GET;
let desaDatasetId: string;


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
  prisma = new PrismaClient({ datasources: { db: { url: useWebIntegrationDatabase() } } });
  stubEnv("NEXTAUTH_SECRET", "thematic-reads-integration-test");
  ({ gisPrisma } = await import("@/infrastructure/database/gis-prisma"));
  ({ GET: template } = await import("@/app/api/gis/thematic/template/route"));
  ({ GET: rows } = await import("@/app/api/gis/thematic/datasets/[id]/rows/route"));
  ({ GET: choropleth } = await import("@/app/api/gis/thematic/datasets/[id]/choropleth/route"));
  ({ GET: masterColumns } = await import("@/app/api/gis/thematic/master/columns/route"));
  ({ GET: masterChoropleth } = await import("@/app/api/gis/thematic/master/choropleth/route"));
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
  unstubAllEnvs();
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

  it("serves a scoped workbook and download headers for a signed-in non-admin", async () => {
    for (const parent of [undefined, "6502000"]) {
      const query = new URLSearchParams({ version: code, level: "DESA", ...(parent ? { parent } : {}) });
      const response = await template(request(`?${query}`));

      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      expect(response.headers.get("Content-Disposition")).toBe(`attachment; filename="template-tematik-desa${parent ? `-${parent}` : ""}.xlsx"`);
      const workbook = XLSX.read(await response.arrayBuffer());
      expect(workbook.SheetNames).toEqual(["Template"]);
      expect(XLSX.utils.sheet_to_json(workbook.Sheets.Template, { header: 1 })).toEqual([
        ["kode", "nama_wilayah", "indikator_1"],
        ...(parent ? [["6502000001", "Desa D"]] : [
          ["6501000001", "Desa A"], ["6501000002", "Desa B"],
          ["6501000003", "Desa C"], ["6502000001", "Desa D"],
        ]),
      ]);
    }
  });

  it("returns error status and message for an unknown version, an invalid level, and an empty scope", async () => {
    await expectHttpError(await template(request(`?version=2097.9&level=DESA`)), 404, "NOT_FOUND", "Versi 2097.9 tidak ditemukan");

    await expectHttpError(await template(request(`?version=${code}&level=kampung`)), 400, "VALIDATION", "Level tidak valid: kampung");

    await expectHttpError(
      await template(request(`?version=${code}&level=DESA&parent=0000`)),
      400,
      "VALIDATION",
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

  it("lists area names and stored values, with and without ?parent=", async () => {
    for (const parent of [undefined, "6501000"]) {
      const query = parent ? `?parent=${parent}` : "";
      const response = await rows(request(query), context());
      expect(response.status).toBe(200);
      const expected = [
        { areaCode: "6501000001", name: "Desa A", data: { jumlah: 10, keterangan: "-" } },
        { areaCode: "6501000002", name: "Desa B", data: { jumlah: "20" } },
        { areaCode: "6501000003", name: "Desa C", data: { jumlah: null } },
      ];
      expect(await response.json()).toEqual(parent ? expected : [
        ...expected, { areaCode: "9999999999", name: "9999999999", data: { jumlah: 5 } },
      ]);
    }
    const all = await (await rows(request(), context())).json();
    expect(all.find((row: { areaCode: string }) => row.areaCode === "9999999999")).toMatchObject({ name: "9999999999" });
    expect(await (await rows(request("?parent=6501000"), context())).json()).toHaveLength(3);
  });

  it("returns 404 for an unknown dataset", async () => {
    const missing = { params: Promise.resolve({ id: "unknown-dataset" }) };
    await expectHttpError(
      await rows(new Request("http://localhost/api/gis/thematic/datasets/unknown-dataset/rows"), missing),
      404,
      "NOT_FOUND",
      "Dataset tidak ditemukan",
    );
  });
});

describe("GET /api/gis/thematic/datasets/:id/choropleth", () => {
  const request = (query: string) => new Request(`http://localhost${GIS_ENDPOINTS.thematicDatasets}/${desaDatasetId}/choropleth${query}`);
  const context = () => ({ params: Promise.resolve({ id: desaDatasetId }) });

  it("returns values and quantile breaks", async () => {
    const response = await choropleth(request("?column=jumlah"), context());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      column: "jumlah", values: { "6501000001": 10, "6501000002": 20, "9999999999": 5 },
      breaks: [5, 5, 10, 10, 20, 20],
    });
  });

  it("returns 400 for a missing column and for a column without numeric values", async () => {
    await expectHttpError(await choropleth(request(""), context()), 400, "VALIDATION", "Query param 'column' wajib diisi");

    await expectHttpError(await choropleth(request("?column=keterangan"), context()), 400, "VALIDATION", "Tidak ada nilai numerik untuk kolom ini");
  });

  it("returns 404 for an unknown dataset", async () => {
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
  });
});

describe("GET /api/gis/thematic/master/columns", () => {
  const request = (level: string) => new Request(`http://localhost${GIS_ENDPOINTS.thematicMasterColumns}?level=${level}`);

  it("returns supported master columns by level", async () => {
    for (const [level, keys] of [
      ["DESA", ["klas", "status_desa", "status_pem"]],
      ["SLS", ["muatan", "luas", "kk", "jumlah_kk", "bstt", "jenis", "dominan"]],
      ["SUB_SLS", ["muatan", "luas", "kk"]],
      ["PROVINSI", []],
    ] as const) {
      const response = await masterColumns(request(level));
      expect(response.status).toBe(200);
      expect((await response.json()).map((column: { key: string }) => column.key)).toEqual(keys);
    }
  });

  it("returns 400 for an invalid level", async () => {
    await expectHttpError(await masterColumns(request("kampung")), 400, "VALIDATION", "Level tidak valid: kampung");
  });
});

describe("GET /api/gis/thematic/master/choropleth", () => {
  const request = (query: string) => new Request(`http://localhost${GIS_ENDPOINTS.thematicMasterChoropleth}${query}`);

  it("returns numeric and categorical values, with and without ?parent=", async () => {
    const cases = [
      { level: "SLS", column: "luas", parent: undefined },
      { level: "SLS", column: "luas", parent: "6501000001" },
      { level: "DESA", column: "klas", parent: undefined },
      { level: "DESA", column: "status_desa", parent: "6501000" },
    ] as const;
    const expected = [
      { kind: "numeric", values: { "6501000001001": 12.5, "6501000001002": 30 }, breaks: [12.5, 12.5, 12.5, 30, 30, 30] },
      { kind: "numeric", values: { "6501000001001": 12.5, "6501000001002": 30 }, breaks: [12.5, 12.5, 12.5, 30, 30, 30] },
      { kind: "categorical", values: { "6501000001": "Swadaya", "6501000002": "Swasembada", "6501000003": "Swadaya" }, categories: ["Swadaya", "Swasembada"] },
      { kind: "categorical", values: { "6501000001": "Perkotaan" }, categories: ["Perkotaan"] },
    ];
    for (const [index, { level, column, parent }] of cases.entries()) {
      const query = new URLSearchParams({ version: code, level, column, ...(parent ? { parent } : {}) });
      const response = await masterChoropleth(request(`?${query}`));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ column, ...expected[index] });
    }
  });

  it("returns 404 for an unknown version and 400 for an unavailable column", async () => {
    await expectHttpError(
      await masterChoropleth(request(`?version=2097.9&level=DESA&column=klas`)),
      404,
      "NOT_FOUND",
      "Versi 2097.9 tidak ditemukan",
    );

    await expectHttpError(
      await masterChoropleth(request(`?version=${code}&level=DESA&column=luas`)),
      400,
      "VALIDATION",
      "Kolom luas tidak tersedia untuk level DESA",
    );
  });
});
