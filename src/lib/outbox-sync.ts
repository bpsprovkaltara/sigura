import { outboxDb } from "./outbox-db";
import { classifyOutboxRow, toSyncPayload } from "./outbox-policy";

interface SyncResult {
  synced: number;
  failed: number;
  errors: string[];
}

/**
 * Sync semua baris outbox (pending + error — tekan tombol = retry eksplisit)
 * ke /api/submissions/sync. Sukses → baris dihapus. 4xx → ditandai error
 * (tidak retry otomatis, biar gak diam-diam gagal terus). Gagal jaringan/5xx
 * → baris dibiarkan pending untuk percobaan berikutnya.
 */
export async function syncPendingSubmissions(activeUserId: string): Promise<SyncResult> {
  const result: SyncResult = { synced: 0, failed: 0, errors: [] };
  const rows = await outboxDb.pendingSubmissions.toArray();

  for (const row of rows) {
    const decision = classifyOutboxRow(row, activeUserId);
    if (decision.action === "skip") continue;
    if (decision.action === "block") {
      const message = "Data offline lama tidak memiliki identitas versi lengkap; ekspor lalu entri ulang.";
      if (row.id != null) {
        await outboxDb.pendingSubmissions.update(row.id, {
          syncStatus: "blocked",
          syncErrorCode: decision.code,
          syncError: message,
        });
      }
      result.failed++;
      result.errors.push(message);
      continue;
    }

    try {
      const res = await fetch("/api/submissions/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(toSyncPayload(row)),
      });

      if (res.ok) {
        if (row.id != null) await outboxDb.pendingSubmissions.delete(row.id);
        result.synced++;
        continue;
      }

      if (res.status >= 400 && res.status < 500) {
        const body = (await res.json().catch(() => ({}))) as {
          error?: string;
          code?: string;
          retryable?: boolean;
        };
        const message = body.error ?? `Gagal (${res.status})`;
        if (row.id != null) {
          await outboxDb.pendingSubmissions.update(row.id, {
            syncStatus: body.retryable === false ? "blocked" : "error",
            syncErrorCode: body.code,
            syncError: message,
          });
        }
        result.failed++;
        result.errors.push(message);
        continue;
      }

      // 5xx — biarkan pending, coba lagi nanti
      result.failed++;
      result.errors.push(`Server error (${res.status})`);
    } catch {
      // Network failure — biarkan pending
      result.failed++;
      result.errors.push("Tidak ada koneksi");
    }
  }

  return result;
}

export async function getOutboxCounts() {
  const pending = await outboxDb.pendingSubmissions.where("syncStatus").equals("pending").count();
  const error = await outboxDb.pendingSubmissions.where("syncStatus").equals("error").count();
  const blocked = await outboxDb.pendingSubmissions.where("syncStatus").equals("blocked").count();
  return { pending, error, blocked };
}
