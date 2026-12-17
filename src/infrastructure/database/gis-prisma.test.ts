import { afterEach, beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted, stubEnv, unstubAllEnvs } from "../../../tests/support/bun-compat";

const { constructed } = hoisted(() => ({ constructed: [] as unknown[] }));

vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    constructor(options: unknown) {
      constructed.push(options);
    }
  },
}));

import { GIS_POOL_SIZE, createGisPrismaClient, gisDatabaseUrl, gisPrisma } from "./gis-prisma";

const DIRECT = "postgresql://sigura:pw@db:5432/sigura_production";
const POOLED = "postgresql://sigura:pw@pgbouncer:6432/sigura_production";

describe("GIS database client", () => {
  beforeEach(() => {
    constructed.length = 0;
    stubEnv("DATABASE_URL", POOLED);
  });

  afterEach(() => unstubAllEnvs());

  test("memakai DIRECT_DATABASE_URL (bypass pooler) dengan pool kecil", () => {
    stubEnv("DIRECT_DATABASE_URL", DIRECT);

    const url = new URL(gisDatabaseUrl());

    // Kredensial, host, dan database tetap utuh; hanya parameter pool yang ditambahkan.
    expect(`${url.username}:${url.password}`).toBe("sigura:pw");
    expect(`${url.protocol}//${url.host}${url.pathname}`).toBe("postgresql://db:5432/sigura_production");
    expect(url.searchParams.get("connection_limit")).toBe(String(GIS_POOL_SIZE));
    expect(url.searchParams.get("pool_timeout")).toBe("20");
  });

  test("fallback ke DATABASE_URL bila DIRECT_DATABASE_URL tidak ada atau kosong", () => {
    stubEnv("DIRECT_DATABASE_URL", undefined);
    expect(new URL(gisDatabaseUrl()).host).toBe("pgbouncer:6432");

    stubEnv("DIRECT_DATABASE_URL", "   ");
    expect(new URL(gisDatabaseUrl()).host).toBe("pgbouncer:6432");
  });

  test("pool kecil menimpa connection_limit/pool_timeout yang sudah ada di URL", () => {
    stubEnv("DIRECT_DATABASE_URL", `${DIRECT}?connection_limit=30&pool_timeout=5&schema=public`);

    const url = new URL(gisDatabaseUrl());

    expect(url.searchParams.get("connection_limit")).toBe(String(GIS_POOL_SIZE));
    expect(url.searchParams.get("pool_timeout")).toBe("20");
    expect(url.searchParams.getAll("connection_limit")).toHaveLength(1);
    expect(url.searchParams.get("schema")).toBe("public");
  });

  test("tanpa DIRECT_DATABASE_URL maupun DATABASE_URL → error eksplisit, bukan URL kosong", () => {
    stubEnv("DIRECT_DATABASE_URL", undefined);
    stubEnv("DATABASE_URL", undefined);

    expect(() => gisDatabaseUrl()).toThrow("DIRECT_DATABASE_URL");
  });

  test("client dibuat dengan URL GIS dan dipakai ulang sebagai singleton", () => {
    stubEnv("DIRECT_DATABASE_URL", DIRECT);

    const first = gisPrisma();
    const second = gisPrisma();

    expect(second).toBe(first);
    expect(constructed).toHaveLength(1);
    expect(constructed[0]).toMatchObject({ datasources: { db: { url: gisDatabaseUrl() } } });
  });

  test("createGisPrismaClient selalu membuat instance baru", () => {
    createGisPrismaClient();
    createGisPrismaClient();

    expect(constructed).toHaveLength(2);
  });
});
