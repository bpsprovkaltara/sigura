import Dexie, { Table } from "dexie";
import type { AreaRow } from "@/modules/forms/areas";

export interface PendingSubmission {
  id?: number;
  projectSlug: string;
  formSlug: string;
  answers: Record<string, unknown>; // field foto tetap base64 data-url sampai sync
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  createdAt: Date;
  syncStatus: "pending" | "error";
  syncError?: string;
}

/** Cache offline daftar wilayah (AreaWidget) — satu baris per versionCode wilkerstat ACTIVE. */
export interface AreaCacheEntry {
  versionCode: string;
  areas: AreaRow[];
  cachedAt: Date;
}

/**
 * Database Dexie terpisah dari AppDatabase (src/lib/db.ts) — outbox v2 tidak
 * menyentuh schema/version chain Business V1 sama sekali.
 */
class OutboxDatabase extends Dexie {
  pendingSubmissions!: Table<PendingSubmission>;
  areaCache!: Table<AreaCacheEntry>;

  constructor() {
    super("SiguraOutboxDB");
    this.version(1).stores({
      pendingSubmissions: "++id, syncStatus, createdAt",
    });
    // v2 (F5-D): cache cascading wilayah supaya AreaWidget tetap jalan offline di lapangan.
    this.version(2).stores({
      pendingSubmissions: "++id, syncStatus, createdAt",
      areaCache: "versionCode",
    });
  }
}

export const outboxDb = new OutboxDatabase();
