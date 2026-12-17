import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { PrismaClient } from "@prisma/client";
import { PrismaAreaRepository } from "@/infrastructure/database/repositories/spatial/prisma-area-repository";
import { integrationDatabaseUrl } from "../support/integration-database";

const versionCode = "2099.1";
let prisma: PrismaClient;
let repository: PrismaAreaRepository;
let versionId: string;

beforeAll(async () => {
  prisma = new PrismaClient({ datasources: { db: { url: integrationDatabaseUrl() } } });
  repository = new PrismaAreaRepository(prisma);
  const version = await prisma.wilkerstatVersion.create({
    data: { code: versionCode, year: 2099, semester: 1, status: "ACTIVE" },
  });
  versionId = version.id;
  await prisma.area.createMany({
    data: [
      { versionId, level: "KABUPATEN", code: "6501", parentCode: "65", name: "Kabupaten A" },
      { versionId, level: "KABUPATEN", code: "6502", parentCode: "65", name: "Kabupaten B" },
    ],
  });
  await prisma.$executeRaw`
    UPDATE "Area"
    SET geom_simplified = ST_Multi(ST_GeomFromText('POLYGON((117 3, 118 3, 118 4, 117 4, 117 3))', 4326))
    WHERE "versionId" = ${versionId} AND code = '6501'`;
});

afterAll(async () => {
  await prisma.area.deleteMany({ where: { versionId } });
  await prisma.wilkerstatVersion.delete({ where: { id: versionId } });
  await prisma.$disconnect();
});

describe("PrismaAreaRepository", () => {
  it("reads versioned rows, paginates, and returns PostGIS GeoJSON", async () => {
    await expect(Promise.resolve(repository.findVersion(versionCode))).resolves.toMatchObject({ id: versionId, status: "ACTIVE" });
    await expect(Promise.resolve(repository.list({ versionId, level: "KABUPATEN", parentCode: "65" }))).resolves.toHaveLength(2);
    await expect(Promise.resolve(repository.listPage({ versionId, page: 2, pageSize: 1 }))).resolves.toMatchObject({ total: 2, rows: [{ code: "6502" }] });
    await expect(Promise.resolve(repository.geojson({ versionId, level: "KABUPATEN" }))).resolves.toMatchObject({
      type: "FeatureCollection",
      features: [{ properties: { code: "6501", name: "Kabupaten A", level: "KABUPATEN" } }],
    });
  });
});
