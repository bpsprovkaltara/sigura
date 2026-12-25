"use client";

import { RefreshCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Cadangan dari service worker saat halaman tidak bisa diambil dan tidak ada di cache. */
export default function OfflinePage() {
  return (
    <div className="bg-blueprint flex min-h-full flex-col items-center justify-center p-6 text-center">
      <WifiOff className="size-10" strokeWidth={1.5} />
      <h1 className="mt-4 font-display text-2xl font-bold">Tidak Ada Koneksi</h1>
      <p className="mb-6 max-w-sm text-muted-foreground">
        Anda sedang offline. Periksa koneksi internet Anda dan coba lagi.
      </p>
      <Button onClick={() => window.location.reload()}>
        <RefreshCw />
        Coba Lagi
      </Button>
    </div>
  );
}
