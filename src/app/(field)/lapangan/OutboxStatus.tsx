"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { outboxDb } from "@/lib/outbox-db";
import { syncPendingSubmissions } from "@/lib/outbox-sync";

export function OutboxStatus() {
  const [syncing, setSyncing] = useState(false);
  const rows = useLiveQuery(() => outboxDb.pendingSubmissions.toArray(), []);
  const pending = rows?.filter((r) => r.syncStatus === "pending").length ?? 0;
  const errors = rows?.filter((r) => r.syncStatus === "error").length ?? 0;

  async function onSync() {
    setSyncing(true);
    const result = await syncPendingSubmissions();
    setSyncing(false);

    if (result.synced > 0) toast.success(`${result.synced} data terkirim`);
    if (result.failed > 0) toast.error(`${result.failed} gagal — ${result.errors[0]}`);
    if (result.synced === 0 && result.failed === 0) toast.info("Tidak ada data untuk disinkron");
  }

  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-4 pt-6">
        <div className="flex gap-4 text-sm">
          <span>
            <span className="font-semibold">{pending}</span> menunggu sync
          </span>
          {errors > 0 && (
            <Badge variant="destructive">{errors} gagal</Badge>
          )}
        </div>
        <Button size="sm" onClick={onSync} disabled={syncing || (pending === 0 && errors === 0)}>
          {syncing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          Sync
        </Button>
      </CardContent>
    </Card>
  );
}
