import "fake-indexeddb/auto";
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import type { outboxDb as OutboxDb } from "@/lib/outbox-db";
import type { loadAreasDexie as LoadAreasDexie } from "./areas";

let outboxDb: typeof OutboxDb;
let loadAreasDexie: typeof LoadAreasDexie;

const cachedAreas = [
  { code: "6501", name: "Bulungan", level: "KABUPATEN" as const, parentCode: "65" },
];

function setOnline(online: boolean) {
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { onLine: online },
  });
}

describe("cache cascading wilayah enumerator", () => {
  beforeAll(async () => {
    ({ outboxDb } = await import("@/lib/outbox-db"));
    ({ loadAreasDexie } = await import("./areas"));
  });

  beforeEach(async () => {
    await outboxDb.open();
    await outboxDb.areaCache.clear();
  });

  afterEach(async () => {
    await outboxDb.areaCache.clear();
  });

  test("cold/offline memakai dataset beserta versionCode yang pernah dicache", async () => {
    await outboxDb.areaCache.put({ versionCode: "2024.1", areas: cachedAreas, cachedAt: new Date() });
    setOnline(false);

    await expect(loadAreasDexie()).resolves.toEqual({ versionCode: "2024.1", areas: cachedAreas });
  });

  test("refresh versi mengganti cache lama dalam satu dataset", async () => {
    await outboxDb.areaCache.put({ versionCode: "2024.1", areas: cachedAreas, cachedAt: new Date() });
    setOnline(true);
    const freshAreas = [{ code: "6502", name: "Malinau", level: "KABUPATEN" as const, parentCode: "65" }];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => Response.json({ versionCode: "2026.1", areas: freshAreas });

    try {
      await expect(loadAreasDexie()).resolves.toEqual({ versionCode: "2026.1", areas: freshAreas });
      const cached = await outboxDb.areaCache.toArray();
      expect(cached).toMatchObject([
        { versionCode: "2026.1", areas: freshAreas },
      ]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
