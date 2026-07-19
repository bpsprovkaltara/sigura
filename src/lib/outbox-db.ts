import Dexie, { Table } from "dexie";
import type { RJSFSchema, UiSchema } from "@rjsf/utils";
import type { AreaRow } from "@/modules/forms/areas";

export interface PendingSubmission {
  id?: number;
  clientSubmissionId?: string;
  ownerUserId?: string;
  formVersionId?: string;
  projectSlug: string;
  formSlug: string;
  answers: Record<string, unknown>; // field foto tetap base64 data-url sampai sync
  areaVersionCode?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  createdAt: Date;
  syncStatus: "pending" | "error" | "blocked";
  syncError?: string;
  syncErrorCode?: string;
}

/** Cache offline daftar wilayah (AreaWidget) — satu baris per versionCode wilkerstat ACTIVE. */
export interface AreaCacheEntry {
  versionCode: string;
  areas: AreaRow[];
  cachedAt: Date;
}

/** Snapshot immutable yang membuat form lapangan bisa dibuka ulang tanpa jaringan. */
export interface FormCacheEntry {
  formVersionId: string;
  ownerUserId: string;
  projectSlug: string;
  formSlug: string;
  formName: string;
  projectName: string;
  schema: RJSFSchema;
  uiSchema?: UiSchema;
  locationMode: "required" | "optional" | "none";
  cachedAt: Date;
}

/**
 * Database Dexie khusus outbox v2; perubahan antrean tidak bergantung pada
 * penyimpanan lokal aplikasi lama.
 */
class OutboxDatabase extends Dexie {
  pendingSubmissions!: Table<PendingSubmission>;
  areaCache!: Table<AreaCacheEntry>;
  formCache!: Table<FormCacheEntry>;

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
    this.version(3)
      .stores({
        pendingSubmissions: "++id, clientSubmissionId, ownerUserId, formVersionId, syncStatus, createdAt",
        areaCache: "versionCode",
        formCache: "formVersionId, ownerUserId, [ownerUserId+projectSlug+formSlug]",
      })
      .upgrade((tx) =>
        tx.table<PendingSubmission>("pendingSubmissions").toCollection().modify((row) => {
          if (!row.formVersionId || !row.clientSubmissionId || !row.ownerUserId) {
            row.syncStatus = "blocked";
            row.syncErrorCode = "FORM_VERSION_REQUIRED";
            row.syncError = "Data offline lama tidak menyimpan versi kuesioner; ekspor lalu entri ulang data ini.";
          }
        })
      );
  }
}

export const outboxDb = new OutboxDatabase();
