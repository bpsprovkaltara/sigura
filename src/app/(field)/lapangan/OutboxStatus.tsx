"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import { Download, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { outboxDb } from "@/lib/outbox-db";
import { syncPendingSubmissions } from "@/lib/outbox-sync";

export function OutboxStatus({ userId }: { userId: string }) {
  const [syncing, setSyncing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const rows = useLiveQuery(() => outboxDb.pendingSubmissions.toArray(), []);
  const pending = rows?.filter((r) => r.syncStatus === "pending").length ?? 0;
  const errors = rows?.filter((r) => r.syncStatus === "error").length ?? 0;
  const blockedRows = rows?.filter((r) => r.syncStatus === "blocked") ?? [];

  async function onSync() {
    setSyncing(true);
    const result = await syncPendingSubmissions(userId);
    setSyncing(false);

    if (result.synced > 0) toast.success(`${result.synced} data terkirim`);
    if (result.failed > 0) toast.error(`${result.failed} gagal — ${result.errors[0]}`);
    if (result.synced === 0 && result.failed === 0) toast.info("Tidak ada data untuk disinkron");
  }

  function exportBlocked() {
    if (blockedRows.length === 0) return;
    const blob = new Blob([JSON.stringify(blockedRows, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `sigura-outbox-tertahan-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function deleteBlocked() {
    setConfirmDelete(false);
    await outboxDb.pendingSubmissions.where("syncStatus").equals("blocked").delete();
    toast.success("Data tertahan dihapus dari perangkat");
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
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
        </div>
        {blockedRows.length > 0 && (
          <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm animate-in fade-in-0 duration-base ease-out">
            <p className="font-medium">{blockedRows.length} data lama tertahan</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Versi kuesioner tidak terekam. Data tidak akan dikirim atau dihapus otomatis.
            </p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="outline" onClick={exportBlocked}>
                <Download className="size-4" /> Ekspor JSON
              </Button>
              <Button size="sm" variant="destructive" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" /> Hapus
              </Button>
            </div>
          </div>
        )}
      </CardContent>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus semua data tertahan?</AlertDialogTitle>
            <AlertDialogDescription>
              {blockedRows.length} data akan dihapus permanen dari perangkat ini. Pastikan sudah ekspor JSON
              terlebih dahulu kalau masih butuh datanya.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={deleteBlocked} className={buttonVariants({ variant: "destructive" })}>
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
