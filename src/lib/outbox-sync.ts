import { outboxDb } from "./outbox-db";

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
export async function syncPendingSubmissions(): Promise<SyncResult> {
  const result: SyncResult = { synced: 0, failed: 0, errors: [] };
  const rows = await outboxDb.pendingSubmissions.toArray();

  for (const row of rows) {
    try {
      const res = await fetch("/api/submissions/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          projectSlug: row.projectSlug,
          formSlug: row.formSlug,
          answers: row.answers,
          latitude: row.latitude,
          longitude: row.longitude,
          accuracy: row.accuracy,
        }),
      });

      if (res.ok) {
        if (row.id != null) await outboxDb.pendingSubmissions.delete(row.id);
        result.synced++;
        continue;
      }

      if (res.status >= 400 && res.status < 500) {
        const body = await res.json().catch(() => ({}));
        const message = body.error ?? `Gagal (${res.status})`;
        if (row.id != null) {
          await outboxDb.pendingSubmissions.update(row.id, { syncStatus: "error", syncError: message });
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
  return { pending, error };
}
