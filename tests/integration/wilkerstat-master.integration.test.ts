import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import { REQUIRED_KABUPATEN_CODES } from "@/core/entities/wilkerstat/levels";
import {
  wilkerstatMasterBatchesPath,
  wilkerstatMasterPath,
  wilkerstatSourceFilePath,
} from "@/shared/contracts/gis/endpoint-manifest";
import { PrismaService } from "../../services/gis/src/prisma/prisma.service";
import { WilkerstatMasterParser } from "../../services/gis/src/wilkerstat/wilkerstat-master.parser";
import { WilkerstatRegistryService } from "../../services/gis/src/wilkerstat/wilkerstat-registry.service";
import { useWebIntegrationDatabase } from "./web-database";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));

const code = "2099.1";
const admin = { user: { id: "wilkerstat-master-integration-admin", role: "ADMIN" } };
const enumerator = { user: { id: "wilkerstat-master-integration-enum", role: "ENUMERATOR" } };
const OVERSIZE = String(20 * 1024 * 1024 + 1);
const DESA = REQUIRED_KABUPATEN_CODES.map((kab) => `${kab}010001`);

let prisma: PrismaService;
let gisPrisma: typeof import("@/infrastructure/database/gis-prisma").gisPrisma;
let importPost: typeof import("@/app/api/gis/wilkerstat/versions/[code]/masters/[dataset]/route").POST;
let listGet: typeof import("@/app/api/gis/wilkerstat/versions/[code]/masters/[dataset]/route").GET;
let batchesGet: typeof import("@/app/api/gis/wilkerstat/versions/[code]/masters/[dataset]/batches/route").GET;
let downloadGet: typeof import("@/app/api/gis/wilkerstat/batches/[batchId]/files/[fileId]/route").GET;
let registry: WilkerstatRegistryService;

const json = <T>(value: T) => JSON.parse(JSON.stringify(value)) as T;
const sourceSemester = (version: string) => version.replace(".", "_");
const masterContext = (dataset = "mfd") => ({ params: Promise.resolve({ code, dataset }) });

function xlsx(rows: Record<string, unknown>[]): Buffer {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), "Sheet 1");
  return Buffer.from(XLSX.write(book, { bookType: "xlsx", type: "buffer" }));
}

function mfdBuffer(bsPerKab = 2, version = code): Buffer {
  return xlsx(
    DESA.map((iddesa) => ({
      semester: sourceSemester(version),
      iddesa,
      kdprov: "65",
      nmprov: "KALIMANTAN UTARA",
      kdkab: iddesa.slice(2, 4),
      nmkab: "TEST",
      kdkec: iddesa.slice(4, 7),
      nmkec: "KEC TEST",
      kddesa: iddesa.slice(7, 10),
      nmdesa: "DESA TEST",
      latitude: 3.1,
      longitude: 117.1,
      jml_subsls: 1,
      jml_sls: 1,
      jml_nonsls: 0,
      jml_bs: iddesa.startsWith("6501") ? bsPerKab : 1,
    })),
  );
}

function importRequest(file: Buffer, dataset = "mfd") {
  const body = new FormData();
  body.set("file", new File([file], "master.xlsx"));
  return new Request(`http://localhost${wilkerstatMasterPath(code, dataset)}`, { method: "POST", body });
}

function headersRequest(headers: HeadersInit) {
  return new Request(`http://localhost${wilkerstatMasterPath(code, "mfd")}`, { method: "POST", headers });
}

async function expectHttpError(response: Response, status: number, error: string, message?: string) {
  expect(response.status).toBe(status);
  const body = await response.json();
  expect(body.error).toBe(error);
  if (message) expect(body.message).toBe(message);
}

async function waitUntilLockWait() {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const waiting = await prisma.$queryRaw<Array<{ n: bigint }>>`
      SELECT count(*)::bigint AS n
      FROM pg_stat_activity
      WHERE pid <> pg_backend_pid()
        AND wait_event_type = 'Lock'
        AND query ILIKE '%WilkerstatImportBatch%'
    `;
    if (Number(waiting[0]?.n ?? 0) > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("impor POST tidak menunggu kunci slot current");
}

async function cleanup() {
  const stale = await prisma.wilkerstatVersion.findMany({ where: { code }, select: { id: true } });
  const ids = stale.map((row) => row.id);
  if (ids.length === 0) return;
  await prisma.areaCorrespondence.deleteMany({
    where: { OR: [{ fromVersionId: { in: ids } }, { toVersionId: { in: ids } }] },
  });
  await prisma.wilkerstatAreaStage.deleteMany({ where: { versionId: { in: ids } } });
  await prisma.area.deleteMany({ where: { versionId: { in: ids } } });
  await prisma.wilkerstatVersion.deleteMany({ where: { id: { in: ids } } });
}

beforeAll(async () => {
  prisma = new PrismaService({ datasources: { db: { url: useWebIntegrationDatabase() } } });
  vi.stubEnv("NEXTAUTH_SECRET", "wilkerstat-master-integration-test");
  ({ gisPrisma } = await import("@/infrastructure/database/gis-prisma"));
  ({ POST: importPost, GET: listGet } = await import(
    "@/app/api/gis/wilkerstat/versions/[code]/masters/[dataset]/route"
  ));
  ({ GET: batchesGet } = await import(
    "@/app/api/gis/wilkerstat/versions/[code]/masters/[dataset]/batches/route"
  ));
  ({ GET: downloadGet } = await import("@/app/api/gis/wilkerstat/batches/[batchId]/files/[fileId]/route"));
  registry = new WilkerstatRegistryService(prisma, new WilkerstatMasterParser());
  getServerSession.mockResolvedValue(admin);
  await cleanup();
});

beforeEach(async () => {
  getServerSession.mockResolvedValue(admin);
  await cleanup();
  await prisma.wilkerstatVersion.create({
    data: { code, year: 2099, semester: 1, status: "DRAFT" },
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

describe("POST /api/gis/wilkerstat/versions/:code/masters/:dataset", () => {
  it("401 tanpa session dan 403 enumerator sebelum badan dibaca", async () => {
    getServerSession.mockResolvedValueOnce(null);
    const unauthorized = headersRequest({
      "content-type": "multipart/form-data; boundary=x",
      "content-length": OVERSIZE,
    });
    const formData = vi.spyOn(unauthorized, "formData");
    await expectHttpError(await importPost(unauthorized, masterContext()), 401, "UNAUTHORIZED", "Session internal tidak valid");
    expect(formData).not.toHaveBeenCalled();

    getServerSession.mockResolvedValueOnce(enumerator);
    const forbidden = headersRequest({
      "content-type": "application/json",
      "content-length": OVERSIZE,
    });
    const forbiddenForm = vi.spyOn(forbidden, "formData");
    await expectHttpError(
      await importPost(forbidden, masterContext()),
      403,
      "FORBIDDEN",
      "Operasi ini membutuhkan ADMIN",
    );
    expect(forbiddenForm).not.toHaveBeenCalled();
  });

  it("Content-Length > 20MB → 413 sebelum formData", async () => {
    const request = headersRequest({
      "content-type": "multipart/form-data; boundary=x",
      "content-length": OVERSIZE,
    });
    const formData = vi.spyOn(request, "formData");

    await expectHttpError(await importPost(request, masterContext()), 413, "PAYLOAD_TOO_LARGE", "Unggahan melebihi 20MB");
    expect(formData).not.toHaveBeenCalled();
  });

  it("Content-Type bukan multipart → 400 sebelum formData", async () => {
    const request = headersRequest({ "content-type": "application/json", "content-length": "2" });
    const formData = vi.spyOn(request, "formData");

    await expectHttpError(
      await importPost(request, masterContext()),
      400,
      "VALIDATION",
      "Content-Type harus multipart/form-data",
    );
    expect(formData).not.toHaveBeenCalled();
  });

  it("impor menyimpan baris dan hash; Nest membaca slot yang sama", async () => {
    const file = mfdBuffer();
    const response = await importPost(importRequest(file), masterContext());
    const result = await response.json();

    expect(response.status).toBe(201);
    expect(result.rowCount).toBe(DESA.length);
    expect(result.dataset).toBe("MFD");

    const nestRows = json(await registry.listRows(code, "mfd", { page: 1, pageSize: 50 }));
    const nextRows = await (
      await listGet(new Request(`http://localhost${wilkerstatMasterPath(code, "mfd")}`), masterContext())
    ).json();
    expect(nextRows).toEqual(nestRows);
    expect(nextRows.total).toBe(DESA.length);

    const pagedQuery = { page: 1, pageSize: 2 };
    const kabQuery = { page: 1, kdkab: "6501" };
    const searchQuery = { page: 1, q: DESA[0] };
    const nextPaged = await (
      await listGet(new Request(`http://localhost${wilkerstatMasterPath(code, "mfd")}?page=1&pageSize=2`), masterContext())
    ).json();
    expect(nextPaged).toEqual(json(await registry.listRows(code, "mfd", pagedQuery)));
    expect(nextPaged.rows).toHaveLength(2);

    const nextKab = await (
      await listGet(new Request(`http://localhost${wilkerstatMasterPath(code, "mfd")}?kdkab=6501`), masterContext())
    ).json();
    expect(nextKab).toEqual(json(await registry.listRows(code, "mfd", kabQuery)));
    expect(nextKab.rows.every((row: { code: string }) => row.code.startsWith("6501"))).toBe(true);

    const nextSearch = await (
      await listGet(new Request(`http://localhost${wilkerstatMasterPath(code, "mfd")}?q=${DESA[0]}`), masterContext())
    ).json();
    expect(nextSearch).toEqual(json(await registry.listRows(code, "mfd", searchQuery)));
    expect(nextSearch.rows.map((row: { code: string }) => row.code)).toEqual([DESA[0]]);

    const stored = await prisma.wilkerstatSourceFile.findFirstOrThrow({ where: { batchId: result.batchId } });
    expect(stored.sha256).toHaveLength(64);
    expect(stored.bytes).not.toBeNull();
  });

  it("file yang sama → alreadyApplied; file berbeda men-supersede batch lama", async () => {
    const firstFile = mfdBuffer();
    const first = await (await importPost(importRequest(firstFile), masterContext())).json();
    const replay = await importPost(importRequest(firstFile), masterContext());
    const replayBody = await replay.json();

    expect(replay.status).toBe(200);
    expect(replayBody).toMatchObject({ alreadyApplied: true, batchId: first.batchId, rowCount: first.rowCount });
    expect(json(await registry.importMaster(code, "mfd", {
      buffer: firstFile,
      originalname: "master.xlsx",
      mimetype: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }, admin.user.id))).toMatchObject({ alreadyApplied: true, batchId: first.batchId });

    const second = await importPost(importRequest(mfdBuffer(3)), masterContext());
    const secondBody = await second.json();
    expect(second.status).toBe(201);
    expect(secondBody.batchId).not.toBe(first.batchId);

    const [old, current] = await Promise.all([
      prisma.wilkerstatImportBatch.findUniqueOrThrow({ where: { id: first.batchId } }),
      prisma.wilkerstatImportBatch.findUniqueOrThrow({ where: { id: secondBody.batchId } }),
    ]);
    expect(old.supersededAt).not.toBeNull();
    expect(current.supersededAt).toBeNull();

    const oldFile = await prisma.wilkerstatSourceFile.findFirstOrThrow({ where: { batchId: first.batchId } });
    expect(oldFile.bytes).toBeNull();
    expect(oldFile.sha256).toHaveLength(64);
  });

  it("parse gagal tidak menyisakan batch", async () => {
    const broken = xlsx([{ semester: sourceSemester(code), iddesa: "6501010001" }]);
    const response = await importPost(importRequest(broken), masterContext());
    expect(response.status).toBe(400);
    const version = await prisma.wilkerstatVersion.findUniqueOrThrow({ where: { code } });
    expect(await prisma.wilkerstatImportBatch.count({ where: { versionId: version.id } })).toBe(0);
  });

  it("POST current-slot kedua yang overlap → 409", async () => {
    const version = await prisma.wilkerstatVersion.findUniqueOrThrow({ where: { code } });
    let release!: () => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    let inserted!: () => void;
    const ready = new Promise<void>((resolve) => {
      inserted = resolve;
    });

    const blocker = prisma.$transaction(
      async (tx) => {
        await tx.wilkerstatImportBatch.create({
          data: {
            versionId: version.id,
            dataset: "MFD",
            scopeCode: "65",
            rowCount: 1,
            codeSetHash: "duplikat",
            stats: {},
            importedById: admin.user.id,
          },
        });
        inserted();
        await hold;
      },
      { timeout: 20_000, maxWait: 20_000 },
    );

    await ready;
    const postPromise = importPost(importRequest(mfdBuffer()), masterContext());
    await waitUntilLockWait();
    release();
    await blocker;

    await expectHttpError(
      await postPromise,
      409,
      "CONFLICT",
      "Import Master File Desa lain sedang berjalan untuk versi ini — coba lagi",
    );
  });
});

describe("GET /api/gis/wilkerstat/versions/:code/masters/:dataset", () => {
  it("401/403 pada baca baris master", async () => {
    getServerSession.mockResolvedValueOnce(null);
    await expectHttpError(
      await listGet(new Request(`http://localhost${wilkerstatMasterPath(code, "mfd")}`), masterContext()),
      401,
      "UNAUTHORIZED",
    );

    getServerSession.mockResolvedValueOnce(enumerator);
    await expectHttpError(
      await listGet(new Request(`http://localhost${wilkerstatMasterPath(code, "mfd")}`), masterContext()),
      403,
      "FORBIDDEN",
    );
  });
});

describe("GET /api/gis/wilkerstat/versions/:code/masters/:dataset/batches", () => {
  it("401/403 pada audit batch", async () => {
    getServerSession.mockResolvedValueOnce(null);
    await expectHttpError(
      await batchesGet(new Request(`http://localhost${wilkerstatMasterBatchesPath(code, "mfd")}`), masterContext()),
      401,
      "UNAUTHORIZED",
    );

    getServerSession.mockResolvedValueOnce(enumerator);
    await expectHttpError(
      await batchesGet(new Request(`http://localhost${wilkerstatMasterBatchesPath(code, "mfd")}`), masterContext()),
      403,
      "FORBIDDEN",
    );
  });

  it("daftar batch sama dengan Nest, termasuk current dan ketersediaan file", async () => {
    await importPost(importRequest(mfdBuffer()), masterContext());
    await importPost(importRequest(mfdBuffer(3)), masterContext());

    const nextBatches = await (
      await batchesGet(new Request(`http://localhost${wilkerstatMasterBatchesPath(code, "mfd")}`), masterContext())
    ).json();
    const nestBatches = json(await registry.listBatches(code, "mfd"));

    expect(nextBatches).toEqual(nestBatches);
    expect(nextBatches).toHaveLength(2);
    expect(nextBatches.filter((batch: { current: boolean }) => batch.current)).toHaveLength(1);
    expect(nextBatches.find((batch: { current: boolean }) => !batch.current)?.files[0]?.available).toBe(false);
  });
});

describe("GET /api/gis/wilkerstat/batches/:batchId/files/:fileId", () => {
  it("401/403 pada unduhan file sumber", async () => {
    const fileContext = { params: Promise.resolve({ batchId: "batch-x", fileId: "file-x" }) };
    getServerSession.mockResolvedValueOnce(null);
    await expectHttpError(
      await downloadGet(new Request(`http://localhost${wilkerstatSourceFilePath("batch-x", "file-x")}`), fileContext),
      401,
      "UNAUTHORIZED",
    );

    getServerSession.mockResolvedValueOnce(enumerator);
    await expectHttpError(
      await downloadGet(new Request(`http://localhost${wilkerstatSourceFilePath("batch-x", "file-x")}`), fileContext),
      403,
      "FORBIDDEN",
    );
  });

  it("unduhan batch aktif memakai nama sistem; batch disupersede → 410", async () => {
    const first = await (await importPost(importRequest(mfdBuffer()), masterContext())).json();
    const oldFileId = (await prisma.wilkerstatSourceFile.findFirstOrThrow({ where: { batchId: first.batchId } })).id;

    const download = await downloadGet(
      new Request(`http://localhost${wilkerstatSourceFilePath(first.batchId, oldFileId)}`),
      { params: Promise.resolve({ batchId: first.batchId, fileId: oldFileId }) },
    );
    expect(download.status).toBe(200);
    expect(download.headers.get("content-disposition")).toBe(`attachment; filename="mfd_2099_1_65.xlsx"`);
    expect(download.headers.get("content-type")).toContain("spreadsheetml");
    expect((await download.arrayBuffer()).byteLength).toBeGreaterThan(0);

    await importPost(importRequest(mfdBuffer(3)), masterContext());
    await expectHttpError(
      await downloadGet(
        new Request(`http://localhost${wilkerstatSourceFilePath(first.batchId, oldFileId)}`),
        { params: Promise.resolve({ batchId: first.batchId, fileId: oldFileId }) },
      ),
      410,
      "GONE",
    );
  });
});
