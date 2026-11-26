import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaService } from "../../services/gis/src/prisma/prisma.service";
import { WilkerstatPolygonParser } from "../../services/gis/src/wilkerstat/wilkerstat-polygon.parser";
import { WilkerstatPolygonService } from "../../services/gis/src/wilkerstat/wilkerstat-polygon.service";
import { useWebIntegrationDatabase } from "./web-database";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));

const code = "2098.2";
const kabCode = "6501";
const url = `http://localhost/api/gis/wilkerstat/versions/${code}/polygon/${kabCode}`;
const context = { params: Promise.resolve({ code, kabCode }) };
const admin = { user: { id: "wilkerstat-polygon-integration-admin", role: "ADMIN" } };
const subSls = "6501010001000101";
const bs = "6501010001001B";
let prisma: PrismaService;
let gisPrisma: typeof import("@/infrastructure/database/gis-prisma").gisPrisma;
let routes: typeof import("@/app/api/gis/wilkerstat/versions/[code]/polygon/[kabCode]/route");
let preview: typeof import("@/app/api/gis/wilkerstat/versions/[code]/polygon/[kabCode]/preview/route").GET;
let nest: WilkerstatPolygonService;

function polygon(property: string, areaCode: string, positions?: number) {
  const square = [[117, 3], [117.01, 3], [117.01, 3.01], [117, 3.01], [117, 3]];
  return JSON.stringify({
    type: "FeatureCollection",
    features: [{
      type: "Feature",
      properties: { [property]: areaCode, periode: "2098_2" },
      geometry: { type: "Polygon", coordinates: [positions ? Array(positions).fill(square[0]) : square] },
    }],
  });
}

function packageBody() {
  const body = new FormData();
  body.set("subSls", new File([polygon("idsubsls", subSls)], "subsls.geojson"));
  body.set("bs2020", new File([polygon("idbs", bs)], "bs2020.geojson"));
  return body;
}

function upload(body = packageBody()) {
  return routes.POST(new Request(url, { method: "POST", body }), context);
}

async function cleanup() {
  await prisma.wilkerstatVersion.deleteMany({ where: { code } });
}

beforeAll(async () => {
  const databaseUrl = useWebIntegrationDatabase();
  prisma = new PrismaService({ datasources: { db: { url: databaseUrl } } });
  nest = new WilkerstatPolygonService(
    prisma,
    new WilkerstatPolygonParser(),
  );
  vi.stubEnv("NEXTAUTH_SECRET", "wilkerstat-polygon-integration-test");
  ({ gisPrisma } = await import("@/infrastructure/database/gis-prisma"));
  routes = await import("@/app/api/gis/wilkerstat/versions/[code]/polygon/[kabCode]/route");
  ({ GET: preview } = await import("@/app/api/gis/wilkerstat/versions/[code]/polygon/[kabCode]/preview/route"));
});

beforeEach(async () => {
  getServerSession.mockResolvedValue(admin);
  await cleanup();
  await prisma.wilkerstatVersion.create({
    data: {
      code, year: 2098, semester: 2, status: "DRAFT",
      batches: {
        create: (["MSUBSLS", "MBS_BS2020"] as const).map((dataset) => ({
          dataset, scopeCode: "65", importedById: admin.user.id, rowCount: 1, codeSetHash: "fixture", stats: {},
        })),
      },
    },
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

describe("Wilkerstat polygon di Next", () => {
  it.each(["POST", "status", "preview"] as const)("401/403 pada %s", async (method) => {
    const handler = method === "preview" ? preview : method === "POST" ? routes.POST : routes.GET;
    const request = new Request(method === "preview" ? `${url}/preview` : url, {
      method: method === "POST" ? "POST" : "GET",
    });
    getServerSession.mockResolvedValueOnce(null);
    expect((await handler(request, context)).status).toBe(401);
    getServerSession.mockResolvedValueOnce({ user: { ...admin.user, role: "ENUMERATOR" } });
    expect((await handler(request, context)).status).toBe(403);
  });

  it("menerapkan paket multi-layer; status dan preview sama dengan Nest", async () => {
    expect((await routes.GET(new Request(url), context)).status).toBe(404);
    const response = await upload();
    expect(response.status).toBe(201);
    const applied = await response.json();
    expect(applied).toMatchObject({ versionCode: code, scopeCode: kabCode, kabCode, rowCount: 2 });
    const status = await routes.GET(new Request(url), context);
    expect(status.status).toBe(200);
    expect(await status.json()).toEqual(JSON.parse(JSON.stringify(await nest.packageStatus(code, kabCode))));

    for (const [query, layer, areaCode] of [
      ["", "SUB_SLS", subSls],
      ["?layer=BS_2020", "BS_2020", bs],
      ["?layer[]=BS_2020", "BS_2020", bs],
    ]) {
      const response = await preview(new Request(`${url}/preview${query}`), context);
      expect(response.status).toBe(200);
      const collection = await response.json();
      expect(collection).toEqual(await nest.preview(code, kabCode, layer));
      expect(collection.features).toMatchObject([{ properties: { code: areaCode } }]);
    }
    expect((await preview(new Request(`${url}/preview?layer=unknown`), context)).status).toBe(400);
    expect((await preview(new Request(`${url}/preview?layer=SUB_SLS&layer=BS_2020`), context)).status).toBe(400);
    const replacementBody = packageBody();
    replacementBody.set("bs2010", new File([polygon("idbs", bs)], "bs2010.geojson"));
    const replacement = await upload(replacementBody);
    expect(replacement.status).toBe(201);
    const replaced = await replacement.json();
    expect(replaced).toMatchObject({ rowCount: 3, stats: { layers: { BS_2010: { count: 1 } } } });
    expect(replaced.batchId).not.toBe(applied.batchId);
  });

  it("dua POST yang mengganti slot current bersamaan menghasilkan satu 409", async () => {
    const initial = await upload();
    expect(initial.status).toBe(201);
    const { batchId } = await initial.json();

    let pending: Promise<Response[]> | undefined;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM "WilkerstatImportBatch" WHERE id = ${batchId} FOR UPDATE
      `;
      pending = Promise.all([upload(), upload()]);
      for (let attempt = 0; attempt < 80; attempt += 1) {
        const [waiting] = await prisma.$queryRaw<Array<{ count: number }>>`
          SELECT count(*)::int AS count
          FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock' AND query ILIKE '%UPDATE%"WilkerstatImportBatch"%'
        `;
        if (waiting.count >= 2) return;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      throw new Error("Kedua handler belum menunggu kunci batch current");
    });

    const responses = await pending!;
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    const winner = await responses.find((response) => response.status === 201)!.json();
    const conflict = await responses.find((response) => response.status === 409)!.json();
    expect(conflict).toMatchObject({
      error: "CONFLICT",
      message: "Import polygon lain sedang berjalan untuk kabupaten ini",
    });
    const status = await routes.GET(new Request(url), context);
    expect(await status.json()).toMatchObject({ id: winner.batchId });
  });

  it("geometri invalid membatalkan penggantian batch current", async () => {
    const initial = await upload();
    expect(initial.status).toBe(201);
    const { batchId } = await initial.json();
    const body = packageBody();
    const invalid = JSON.parse(polygon("idsubsls", subSls));
    invalid.features[0].geometry.coordinates = [[[117, 3], [118, 4], [118, 3], [117, 4], [117, 3]]];
    body.set("subSls", new File([JSON.stringify(invalid)], "invalid.geojson"));
    expect((await upload(body)).status).toBe(400);
    const status = await routes.GET(new Request(url), context);
    expect(await status.json()).toMatchObject({ id: batchId });
  });

  it("menolak ukuran, field, nama file, dan kompleksitas sebelum menerapkan paket", async () => {
    const oversized = new Request(url, {
      method: "POST",
      headers: { "content-type": "multipart/form-data; boundary=x", "content-length": "20971521" },
    });
    expect((await routes.POST(oversized, context)).status).toBe(413);
    const oversizedBody = packageBody();
    oversizedBody.set("bs2010", new File([new Uint8Array(20 * 1024 * 1024)], "bs2010.geojson"));
    expect((await upload(oversizedBody)).status).toBe(413);

    const malformed = new Request(url, {
      method: "POST", headers: { "content-type": "multipart/form-data; boundary=x" }, body: "invalid multipart",
    });
    expect((await routes.POST(malformed, context)).status).toBe(400);
    const nonMultipart = new Request(url, { method: "POST", body: "{}" });
    expect((await routes.POST(nonMultipart, context)).status).toBe(400);

    const multiPolygon = JSON.parse(polygon("idsubsls", subSls));
    multiPolygon.features[0].geometry = { type: "MultiPolygon", coordinates: null };

    for (const modify of [
      (body: FormData) => body.append("subSls", body.get("subSls")!),
      (body: FormData) => body.set("unexpected", "text"),
      (body: FormData) => body.delete("bs2020"),
      (body: FormData) => body.set("subSls", new File([polygon("idsubsls", subSls)], "../subsls.geojson")),
      (body: FormData) => body.set("subSls", new File([polygon("idsubsls", subSls)], `${"a".repeat(256)}.geojson`)),
      (body: FormData) => body.set("subSls", new File([polygon("idsubsls", subSls, 250_001)], "subsls.geojson")),
      (body: FormData) => body.set("subSls", new File([JSON.stringify(multiPolygon)], "subsls.geojson")),
    ]) {
      const body = packageBody();
      modify(body);
      expect((await upload(body)).status).toBe(400);
    }
    expect((await routes.GET(new Request(url), context)).status).toBe(404);
  });
});
