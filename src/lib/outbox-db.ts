import Dexie, { Table } from "dexie";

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

/**
 * Database Dexie terpisah dari AppDatabase (src/lib/db.ts) — outbox v2 tidak
 * menyentuh schema/version chain Business V1 sama sekali.
 */
class OutboxDatabase extends Dexie {
  pendingSubmissions!: Table<PendingSubmission>;

  constructor() {
    super("SiguraOutboxDB");
    this.version(1).stores({
      pendingSubmissions: "++id, syncStatus, createdAt",
    });
  }
}

export const outboxDb = new OutboxDatabase();
