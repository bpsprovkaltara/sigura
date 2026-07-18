import { outboxDb } from "@/lib/outbox-db";
import type { AreaLevelName } from "./palette";

export interface AreaRow {
  code: string;
  name: string;
  level: AreaLevelName;
  parentCode: string | null;
}

const SESSION_KEY = "sigura:areas:current";

async function fetchAreas(): Promise<{ versionCode: string; areas: AreaRow[] } | null> {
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
export async function loadAreasSession(): Promise<AreaRow[]> {
  const cached = sessionStorage.getItem(SESSION_KEY);
  if (cached) {
    try {
      return (JSON.parse(cached) as { areas: AreaRow[] }).areas;
    } catch {
      // cache korup — abaikan, fetch ulang di bawah
    }
  }
  const fresh = await fetchAreas();
  if (!fresh) return [];
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(fresh));
  } catch {
    // storage penuh / mode privat — lanjut tanpa cache
  }
  return fresh.areas;
}

/**
 * Enumerator (lapangan, bisa berhari-hari tanpa koneksi): Dexie. Online →
 * refresh dari server bila versionCode berubah. Offline / fetch gagal → pakai
 * cache lama apa adanya (cascading tetap jalan).
 */
export async function loadAreasDexie(): Promise<AreaRow[]> {
  const cached = await outboxDb.areaCache.toCollection().first();
  if (typeof navigator !== "undefined" && !navigator.onLine) return cached?.areas ?? [];

  try {
    const fresh = await fetchAreas();
    if (!fresh) return cached?.areas ?? [];
    if (cached?.versionCode !== fresh.versionCode) {
      await outboxDb.areaCache.clear();
      await outboxDb.areaCache.put({ versionCode: fresh.versionCode, areas: fresh.areas, cachedAt: new Date() });
    }
    return fresh.areas;
  } catch {
    return cached?.areas ?? []; // fetch gagal walau navigator.onLine bilang online — pakai cache lama
  }
}
