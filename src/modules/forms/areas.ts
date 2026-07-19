import { outboxDb } from "@/lib/outbox-db";
import type { AreaLevelName } from "./palette";

export interface AreaRow {
  code: string;
  name: string;
  level: AreaLevelName;
  parentCode: string | null;
}

export interface AreaDataset {
  versionCode: string;
  areas: AreaRow[];
}

const SESSION_KEY = "sigura:areas:current";

async function fetchAreas(): Promise<AreaDataset | null> {
  const res = await fetch("/api/areas");
  if (!res.ok) return null;
  const body = (await res.json()) as { versionCode: string | null; areas: AreaRow[] };
  if (!body.versionCode) return null;
  return { versionCode: body.versionCode, areas: body.areas };
}

/**
 * Halaman publik (anonim, sekali isi form): sessionStorage — cukup untuk satu
 * sesi tab, versi wilkerstat tidak berganti di tengah pengisian.
 */
export async function loadAreasSession(): Promise<AreaDataset | null> {
  const cached = sessionStorage.getItem(SESSION_KEY);
  if (cached) {
    try {
      const parsed = JSON.parse(cached) as AreaDataset;
      if (parsed.versionCode && Array.isArray(parsed.areas)) return parsed;
    } catch {
      // cache korup — abaikan, fetch ulang di bawah
    }
  }
  const fresh = await fetchAreas();
  if (!fresh) return null;
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(fresh));
  } catch {
    // storage penuh / mode privat — lanjut tanpa cache
  }
  return fresh;
}

/**
 * Enumerator (lapangan, bisa berhari-hari tanpa koneksi): Dexie. Online →
 * refresh dari server bila versionCode berubah. Offline / fetch gagal → pakai
 * cache lama apa adanya (cascading tetap jalan).
 */
export async function loadAreasDexie(): Promise<AreaDataset | null> {
  const cached = await outboxDb.areaCache.toCollection().first();
  const cachedDataset = cached ? { versionCode: cached.versionCode, areas: cached.areas } : null;
  if (typeof navigator !== "undefined" && !navigator.onLine) return cachedDataset;

  try {
    const fresh = await fetchAreas();
    if (!fresh) return cachedDataset;
    if (cached?.versionCode !== fresh.versionCode) {
      await outboxDb.transaction("rw", outboxDb.areaCache, async () => {
        await outboxDb.areaCache.clear();
        await outboxDb.areaCache.put({ versionCode: fresh.versionCode, areas: fresh.areas, cachedAt: new Date() });
      });
    }
    return fresh;
  } catch {
    return cachedDataset; // fetch gagal walau navigator.onLine bilang online — pakai cache lama
  }
}
