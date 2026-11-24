import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import { GIS_ENDPOINTS } from "@/shared/contracts/gis/endpoint-manifest";
import { PrismaService } from "../../services/gis/src/prisma/prisma.service";
import { ThematicService } from "../../services/gis/src/thematic/thematic.service";
import { useWebIntegrationDatabase } from "./web-database";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));

const code = "2096.4";
const admin = { user: { id: "thematic-mutations-integration-user", role: "ADMIN" } };
const enumerator = { user: { id: "thematic-mutations-integration-enum", role: "ENUMERATOR" } };
const mapping = {
  name: "Penduduk",
  source: "BPS",
  joinColumn: "kode",
  level: "DESA",
  columns: [
    { key: "jumlah", label: "Jumlah", type: "number" as const },
    { key: "ket", label: "Keterangan", type: "string" as const },
  ],
};
const rows = [
  { kode: "6501000001", jumlah: 10, ket: "a" },
  { kode: "6501000002", jumlah: 20, ket: "b" },
  { kode: "9999999999", jumlah: 5, ket: "x" },
];

let prisma: PrismaService;
let gisPrisma: typeof import("@/infrastructure/database/gis-prisma").gisPrisma;
let importPost: typeof import("@/app/api/gis/thematic/import/route").POST;
let commitPost: typeof import("@/app/api/gis/thematic/import/[id]/commit/route").POST;
let patchDataset: typeof import("@/app/api/gis/thematic/datasets/[id]/route").PATCH;
let deleteDataset: typeof import("@/app/api/gis/thematic/datasets/[id]/route").DELETE;
let listDatasets: typeof import("@/app/api/gis/thematic/datasets/route").GET;
let legacy: ThematicService;
let workbook: Buffer;
let nextDatasetId: string;
let nestDatasetId: string;

const json = <T>(value: T) => JSON.parse(JSON.stringify(value)) as T;

function xlsxBuffer(data: Record<string, unknown>[]): Buffer {
  const sheet = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "Data");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

function importRequest(file: Buffer, version = code) {
  const body = new FormData();
  body.set("file", new File([file], "data.xlsx"));
  body.set("version", version);
  return new Request(`http://localhost${GIS_ENDPOINTS.thematicImport}`, { method: "POST", body });
}

function commitRequest(id: string, body: unknown = mapping) {
  return new Request(`http://localhost${GIS_ENDPOINTS.thematicImport}/${id}/commit`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function datasetRequest(id: string, method: "PATCH" | "DELETE", body?: unknown) {
  return new Request(`http://localhost${GIS_ENDPOINTS.thematicDatasets}/${id}`, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
}

function datasetContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

async function expectHttpError(response: Response, status: number, error: string, message: string) {
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ error, message });
}

async function expectLegacyAppError(run: () => Promise<unknown>, error: string, message: string) {
  try {
    await run();
  } catch (caught) {
    expect(caught).toMatchObject({ name: "AppError", code: error, message });
    return;
  }
  expect.fail(`expected AppError ${error}`);
}

function withoutImportId(result: { importId: string }) {
  const rest = { ...result } as Record<string, unknown>;
  delete rest.importId;
  return rest;
}

async function cleanup() {
  await prisma.thematicDataset.deleteMany({ where: { version: { code } } });
  await prisma.area.deleteMany({ where: { version: { code } } });
  await prisma.wilkerstatVersion.deleteMany({ where: { code } });
}

beforeAll(async () => {
  prisma = new PrismaService({ datasources: { db: { url: useWebIntegrationDatabase() } } });
  vi.stubEnv("NEXTAUTH_SECRET", "thematic-mutations-integration-test");
  ({ gisPrisma } = await import("@/infrastructure/database/gis-prisma"));
  ({ POST: importPost } = await import("@/app/api/gis/thematic/import/route"));
  ({ POST: commitPost } = await import("@/app/api/gis/thematic/import/[id]/commit/route"));
  ({ PATCH: patchDataset, DELETE: deleteDataset } = await import("@/app/api/gis/thematic/datasets/[id]/route"));
  ({ GET: listDatasets } = await import("@/app/api/gis/thematic/datasets/route"));
  legacy = new ThematicService(prisma);
  getServerSession.mockResolvedValue(admin);
  workbook = xlsxBuffer(rows);
  await cleanup();

  const version = await prisma.wilkerstatVersion.create({
    data: { code, year: 2096, semester: 4, status: "ARCHIVED" },
  });
  await prisma.area.createMany({
    data: [
      { versionId: version.id, level: "DESA", code: "6501000001", parentCode: "6501000", name: "Desa A" },
      { versionId: version.id, level: "DESA", code: "6501000002", parentCode: "6501000", name: "Desa B" },
    ],
  });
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

describe("POST /api/gis/thematic/import", () => {
  it("rejects a request without a session and a non-admin", async () => {
    getServerSession.mockResolvedValueOnce(null);
    await expectHttpError(await importPost(importRequest(workbook)), 401, "UNAUTHORIZED", "Session internal tidak valid");

    getServerSession.mockResolvedValueOnce(enumerator);
    await expectHttpError(await importPost(importRequest(workbook)), 403, "FORBIDDEN", "Operasi ini membutuhkan ADMIN");
  });

  it("keeps the Nest 404 for an unknown version and 400 for an empty workbook", async () => {
    await expectHttpError(
      await importPost(importRequest(workbook, "2096.9")),
      404,
      "NOT_FOUND",
      "Versi 2096.9 tidak ditemukan",
    );
    await expectLegacyAppError(() => legacy.dryRun(workbook, "2096.9"), "NOT_FOUND", "Versi 2096.9 tidak ditemukan");

    const empty = xlsxBuffer([]);
    await expectHttpError(await importPost(importRequest(empty)), 400, "VALIDATION", "File tidak berisi baris data");
    await expectLegacyAppError(() => legacy.dryRun(empty, code), "VALIDATION", "File tidak berisi baris data");
  });

  it("preserves the Nest dry-run payload besides importId", async () => {
    const response = await importPost(importRequest(workbook));
    const next = await response.json();
    const nest = await legacy.dryRun(workbook, code);

    expect(response.status).toBe(200);
    expect(next.importId).toEqual(expect.any(String));
    expect(withoutImportId(next)).toEqual(withoutImportId(json(nest)));
    expect(next.suggestedJoinColumn).toBe("kode");
    expect(next.rowCount).toBe(3);
    expect(next.unmatchedCodes).toEqual(["9999999999"]);
  });
});

describe("POST /api/gis/thematic/import/:id/commit", () => {
  it("keeps the Nest 404 for an expired import and 400 when no rows match the level", async () => {
    await expectHttpError(
      await commitPost(commitRequest("missing-import"), datasetContext("missing-import")),
      404,
      "NOT_FOUND",
      "Import tidak ditemukan atau kedaluwarsa — ulangi upload",
    );
    await expectLegacyAppError(
      () => legacy.commit("missing-import", mapping, admin.user.id),
      "NOT_FOUND",
      "Import tidak ditemukan atau kedaluwarsa — ulangi upload",
    );

    const imported = await (await importPost(importRequest(workbook))).json();
    await expectHttpError(
      await commitPost(commitRequest(imported.importId, { ...mapping, level: "SLS" }), datasetContext(imported.importId)),
      400,
      "VALIDATION",
      "Tidak ada baris yang cocok dengan Area pada level/versi terpilih",
    );
  });

  it("imports then commits a new dataset end-to-end, matching Nest", async () => {
    const nextDry = await (await importPost(importRequest(workbook))).json();
    const nestDry = await legacy.dryRun(workbook, code);

    const nextResponse = await commitPost(commitRequest(nextDry.importId), datasetContext(nextDry.importId));
    const nextCommit = await nextResponse.json();
    const nestCommit = await legacy.commit(nestDry.importId, mapping, admin.user.id);

    expect(nextResponse.status).toBe(200);
    nextDatasetId = nextCommit.datasetId;
    nestDatasetId = nestCommit.datasetId;
    expect(nextCommit).toEqual({
      datasetId: nextDatasetId,
      rowCount: 2,
      unmatchedCodes: ["9999999999"],
      duplicateCodes: [],
      mode: "new",
    });
    expect(json(nestCommit)).toEqual({ ...nextCommit, datasetId: nestDatasetId });

    const listed = await (await listDatasets(new Request(`http://localhost${GIS_ENDPOINTS.thematicDatasets}?version=${code}`))).json();
    expect(listed.map((row: { id: string }) => row.id)).toEqual(expect.arrayContaining([nextCommit.datasetId, nestCommit.datasetId]));

    const stored = await prisma.thematicRow.findMany({
      where: { datasetId: nextCommit.datasetId },
      orderBy: { areaCode: "asc" },
    });
    expect(stored.map((row) => ({ areaCode: row.areaCode, data: row.data }))).toEqual([
      { areaCode: "6501000001", data: { jumlah: 10, ket: "a" } },
      { areaCode: "6501000002", data: { jumlah: 20, ket: "b" } },
    ]);
    expect(await prisma.thematicDataset.findUnique({ where: { id: nextCommit.datasetId } })).toMatchObject({
      createdById: admin.user.id,
      name: "Penduduk",
      source: "BPS",
    });
  });
});

describe("PATCH /api/gis/thematic/datasets/:id", () => {
  it("keeps the Nest 404 for an unknown dataset", async () => {
    await expectHttpError(
      await patchDataset(datasetRequest("unknown-dataset", "PATCH", { name: "X" }), datasetContext("unknown-dataset")),
      404,
      "NOT_FOUND",
      "Dataset tidak ditemukan",
    );
    await expectLegacyAppError(() => legacy.updateDataset("unknown-dataset", { name: "X" }), "NOT_FOUND", "Dataset tidak ditemukan");
  });

  it("updates metadata and column labels the same way as Nest", async () => {
    const body = { name: "Penduduk 2026", columns: [{ key: "jumlah", label: "Jumlah penduduk" }] };
    const stripIds = (record: Record<string, unknown>) => {
      const rest = { ...record };
      delete rest.id;
      delete rest.createdAt;
      delete rest.versionId;
      return rest;
    };

    const response = await patchDataset(datasetRequest(nextDatasetId, "PATCH", body), datasetContext(nextDatasetId));
    const nextUpdated = await response.json();
    const nestUpdated = json(await legacy.updateDataset(nestDatasetId, body));

    expect(response.status).toBe(200);
    expect(nextUpdated.id).toBe(nextDatasetId);
    expect(nestUpdated.id).toBe(nestDatasetId);
    expect(stripIds(nextUpdated)).toEqual(stripIds(nestUpdated));
    expect(await prisma.thematicDataset.findUnique({ where: { id: nextDatasetId } })).toMatchObject({
      name: "Penduduk 2026",
      columns: [
        { key: "jumlah", label: "Jumlah penduduk", type: "number" },
        { key: "ket", label: "Keterangan", type: "string" },
      ],
    });
  });
});

describe("DELETE /api/gis/thematic/datasets/:id", () => {
  it("keeps the Nest 404 for an unknown dataset", async () => {
    await expectHttpError(
      await deleteDataset(datasetRequest("unknown-dataset", "DELETE"), datasetContext("unknown-dataset")),
      404,
      "NOT_FOUND",
      "Dataset tidak ditemukan",
    );
    await expectLegacyAppError(() => legacy.deleteDataset("unknown-dataset"), "NOT_FOUND", "Dataset tidak ditemukan");
  });

  it("deletes the dataset and its rows, matching Nest", async () => {
    const response = await deleteDataset(datasetRequest(nextDatasetId, "DELETE"), datasetContext(nextDatasetId));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(json(await legacy.deleteDataset(nestDatasetId)));
    expect(await prisma.thematicDataset.findUnique({ where: { id: nextDatasetId } })).toBeNull();
    expect(await prisma.thematicRow.count({ where: { datasetId: nextDatasetId } })).toBe(0);

    await expectHttpError(
      await deleteDataset(datasetRequest(nextDatasetId, "DELETE"), datasetContext(nextDatasetId)),
      404,
      "NOT_FOUND",
      "Dataset tidak ditemukan",
    );
  });
});
