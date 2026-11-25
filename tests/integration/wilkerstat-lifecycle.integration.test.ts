import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GIS_ENDPOINTS } from "@/shared/contracts/gis/endpoint-manifest";
import { PrismaService } from "../../services/gis/src/prisma/prisma.service";
import { WilkerstatReadinessService } from "../../services/gis/src/wilkerstat/wilkerstat-readiness.service";
import { WilkerstatReleaseService } from "../../services/gis/src/wilkerstat/wilkerstat-release.service";
import { WilkerstatVersionService } from "../../services/gis/src/wilkerstat/wilkerstat-version.service";
import { useWebIntegrationDatabase } from "./web-database";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));

const code = "2097.1";
const admin = { user: { id: "wilkerstat-lifecycle-integration-admin", role: "ADMIN" } };
const enumerator = { user: { id: "wilkerstat-lifecycle-integration-enum", role: "ENUMERATOR" } };

let prisma: PrismaService;
let gisPrisma: typeof import("@/infrastructure/database/gis-prisma").gisPrisma;
let listGet: typeof import("@/app/api/gis/versions/route").GET;
let createPost: typeof import("@/app/api/gis/wilkerstat/versions/route").POST;
let detailGet: typeof import("@/app/api/gis/wilkerstat/versions/[code]/route").GET;
let cancelPost: typeof import("@/app/api/gis/wilkerstat/versions/[code]/cancel/route").POST;
let releasePost: typeof import("@/app/api/gis/wilkerstat/versions/[code]/release/route").POST;
let rollbackPost: typeof import("@/app/api/gis/wilkerstat/versions/[code]/rollback/route").POST;
let versions: WilkerstatVersionService;
let readiness: WilkerstatReadinessService;
let releases: WilkerstatReleaseService;

const json = <T>(value: T) => JSON.parse(JSON.stringify(value)) as T;

function codeContext(value = code) {
  return { params: Promise.resolve({ code: value }) };
}

function createRequest(body: unknown) {
  return new Request(`http://localhost${GIS_ENDPOINTS.wilkerstatVersions}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function actionRequest(path: "cancel" | "release" | "rollback", value = code) {
  return new Request(`http://localhost${GIS_ENDPOINTS.wilkerstatVersions}/${value}/${path}`, { method: "POST" });
}

async function expectHttpError(response: Response, status: number, error: string, message?: string) {
  expect(response.status).toBe(status);
  const body = await response.json();
  expect(body.error).toBe(error);
  if (message) expect(body.message).toBe(message);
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

async function seedDraft() {
  await cleanup();
  return prisma.wilkerstatVersion.create({
    data: { code, year: 2097, semester: 1, status: "DRAFT" },
  });
}

beforeAll(async () => {
  prisma = new PrismaService({ datasources: { db: { url: useWebIntegrationDatabase() } } });
  vi.stubEnv("NEXTAUTH_SECRET", "wilkerstat-lifecycle-integration-test");
  ({ gisPrisma } = await import("@/infrastructure/database/gis-prisma"));
  ({ GET: listGet } = await import("@/app/api/gis/versions/route"));
  ({ POST: createPost } = await import("@/app/api/gis/wilkerstat/versions/route"));
  ({ GET: detailGet } = await import("@/app/api/gis/wilkerstat/versions/[code]/route"));
  ({ POST: cancelPost } = await import("@/app/api/gis/wilkerstat/versions/[code]/cancel/route"));
  ({ POST: releasePost } = await import("@/app/api/gis/wilkerstat/versions/[code]/release/route"));
  ({ POST: rollbackPost } = await import("@/app/api/gis/wilkerstat/versions/[code]/rollback/route"));
  versions = new WilkerstatVersionService(prisma);
  readiness = new WilkerstatReadinessService(prisma);
  releases = new WilkerstatReleaseService(prisma);
  getServerSession.mockResolvedValue(admin);
  await cleanup();
});

beforeEach(async () => {
  getServerSession.mockResolvedValue(admin);
  await seedDraft();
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

describe("GET /api/gis/versions", () => {
  it("enumerator yang login melihat versi yang sama dengan Nest", async () => {
    getServerSession.mockResolvedValue(enumerator);
    const response = await listGet(new Request(`http://localhost${GIS_ENDPOINTS.versions}`));
    const listed = await response.json();
    const nest = json(await versions.listVersions());

    expect(response.status).toBe(200);
    expect(listed).toEqual(expect.arrayContaining([expect.objectContaining({ code, status: "DRAFT" })]));
    expect(listed.find((row: { code: string }) => row.code === code)).toEqual(
      nest.find((row) => row.code === code),
    );
  });
});

describe("POST /api/gis/wilkerstat/versions", () => {
  it("401 tanpa session dan 403 enumerator sebelum body dibaca", async () => {
    getServerSession.mockResolvedValueOnce(null);
    const unauthorized = createRequest({ code: "2097.2" });
    const jsonSpy = vi.spyOn(unauthorized, "json");
    await expectHttpError(await createPost(unauthorized), 401, "UNAUTHORIZED", "Session internal tidak valid");
    expect(jsonSpy).not.toHaveBeenCalled();

    getServerSession.mockResolvedValueOnce(enumerator);
    await expectHttpError(
      await createPost(createRequest({ code: "2097.2" })),
      403,
      "FORBIDDEN",
      "Operasi ini membutuhkan ADMIN",
    );
  });

  it("kode yang sudah ada → 409 sama dengan Nest", async () => {
    const response = await createPost(createRequest({ code }));
    await expectHttpError(response, 409, "CONFLICT", `Versi ${code} sudah ada dengan status DRAFT`);

    await expect(versions.createVersion(code)).rejects.toMatchObject({
      code: "CONFLICT",
      message: `Versi ${code} sudah ada dengan status DRAFT`,
    });
  });
});

describe("GET /api/gis/wilkerstat/versions/:code", () => {
  it("401/403 pada laporan readiness", async () => {
    getServerSession.mockResolvedValueOnce(null);
    await expectHttpError(await detailGet(new Request(`http://localhost${GIS_ENDPOINTS.wilkerstatVersions}/${code}`), codeContext()), 401, "UNAUTHORIZED");

    getServerSession.mockResolvedValueOnce(enumerator);
    await expectHttpError(await detailGet(new Request(`http://localhost${GIS_ENDPOINTS.wilkerstatVersions}/${code}`), codeContext()), 403, "FORBIDDEN");
  });

  it("fail-closed: draft kosong tidak releasable, payload sama dengan Nest", async () => {
    const response = await detailGet(
      new Request(`http://localhost${GIS_ENDPOINTS.wilkerstatVersions}/${code}`),
      codeContext(),
    );
    const next = await response.json();
    const nest = json(await readiness.report(code));

    expect(response.status).toBe(200);
    expect(next.releasable).toBe(false);
    expect(next.blockers.length).toBeGreaterThan(0);
    expect(next).toEqual(nest);
  });

  it("versi tidak ada → 404", async () => {
    await expectHttpError(
      await detailGet(
        new Request(`http://localhost${GIS_ENDPOINTS.wilkerstatVersions}/2097.2`),
        codeContext("2097.2"),
      ),
      404,
      "NOT_FOUND",
      "Versi 2097.2 tidak ditemukan",
    );
  });
});

describe("POST release / rollback / cancel", () => {
  it("401/403 pada setiap mutasi admin", async () => {
    for (const [handler, path] of [
      [releasePost, "release"],
      [rollbackPost, "rollback"],
      [cancelPost, "cancel"],
    ] as const) {
      getServerSession.mockResolvedValueOnce(null);
      await expectHttpError(await handler(actionRequest(path), codeContext()), 401, "UNAUTHORIZED");
      getServerSession.mockResolvedValueOnce(enumerator);
      await expectHttpError(await handler(actionRequest(path), codeContext()), 403, "FORBIDDEN");
    }
  });

  it("rilis draft kosong → 409 dan tidak menulis Area", async () => {
    const response = await releasePost(actionRequest("release"), codeContext());
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: "CONFLICT" });
    await expect(releases.release(code)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await prisma.area.count({ where: { version: { code } } })).toBe(0);
  });

  it("rollback DRAFT → 409 sama dengan Nest", async () => {
    const response = await rollbackPost(actionRequest("rollback"), codeContext());
    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.error).toBe("CONFLICT");
    expect(body.message).toContain("DRAFT");

    await expect(releases.rollback(code)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rollback → 409 saat advisory lock dipegang koneksi lain", async () => {
    await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ locked: boolean }>>`
        SELECT pg_try_advisory_xact_lock(hashtext('sigura:wilkerstat-import')) AS locked`;
      expect(rows[0]?.locked).toBe(true);

      const response = await rollbackPost(actionRequest("rollback"), codeContext());
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({
        error: "CONFLICT",
        message: "Rilis atau import Wilkerstat lain sedang berjalan",
      });
    });
  });

  it("cancel menghapus batch dan menandai CANCELLED seperti Nest", async () => {
    const response = await cancelPost(actionRequest("cancel"), codeContext());
    const next = await response.json();

    expect(response.status).toBe(201);
    expect(next).toMatchObject({ code, status: "CANCELLED" });
    expect(await prisma.wilkerstatVersion.findUniqueOrThrow({ where: { code } })).toMatchObject({
      status: "CANCELLED",
    });
    expect(await prisma.wilkerstatImportBatch.count({ where: { version: { code } } })).toBe(0);
  });
});
