"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Cloud, CloudOff, Loader2 } from "lucide-react";
import { db } from "@/lib/db";
import { useSession } from "next-auth/react";

export function SyncButton() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"idle" | "success" | "error">("idle");
  const { data: session } = useSession();

  const handleSync = async () => {
    if (!session) {
      alert("Anda harus login untuk sinkronisasi");
      return;
    }

    setIsSyncing(true);
    setSyncStatus("idle");

    try {
      // Get all unsynced businesses from IndexedDB
      const unsyncedBusinesses = await db.businesses
        .filter((business) => !business.isSynced)
        .toArray();

      if (unsyncedBusinesses.length === 0) {
        alert("Tidak ada data untuk disinkronkan");
        setIsSyncing(false);
        return;
      }

      // Send to server
      const response = await fetch("/api/businesses/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          businesses: unsyncedBusinesses.map((business) => ({
            id: business.id,
            name: business.name,
            commercialName: business.commercialName,
            ownerName: business.ownerName,
            address: business.address,
            phone: business.phone,
            whatsapp: business.whatsapp,
            email: business.email,
            website: business.website,
            businessActivity: business.businessActivity,
            products: business.products,
            nib: business.nib,
            category: business.category,
            kbli: business.kbli,
            status: business.status,
            latitude: business.latitude,
            longitude: business.longitude,
            accuracy: business.accuracy,
            photoBlob: business.photo, // Using base64 photo
            slsCode: business.slsCode ?? null,
            createdAt: business.createdAt,
          })),
        }),
      });

      if (!response.ok) {
        throw new Error("Gagal sinkronisasi");
      }

      const result = await response.json();

      // Mark as synced in IndexedDB
      for (const syncedBusiness of result.syncedBusinesses) {
        await db.businesses.update(syncedBusiness.localId, {
          isSynced: true,
          syncedAt: new Date(),
        });
      }

      setSyncStatus("success");
      alert(
        `Berhasil sinkronisasi ${result.synced} data${result.errors > 0 ? `, ${result.errors} error` : ""
        }`
      );
    } catch (error) {
      console.error("Sync error:", error);
      setSyncStatus("error");
      alert("Gagal sinkronisasi. Periksa koneksi internet Anda.");
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <Button
      size="sm"
      variant="ghost"
      onClick={handleSync}
      disabled={isSyncing}
      className={`shadow-lg bg-white/90 backdrop-blur text-primary border border-orange-100 hover:bg-accent hover:text-primary-foreground transition-all duration-300 rounded-full px-4 ${syncStatus === "success" ? "ring-2 ring-accent" : ""}`}
    >
      {isSyncing ? (
        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
      ) : syncStatus === "error" ? (
        <CloudOff className="h-4 w-4 mr-2 text-red-500" />
      ) : (
        <Cloud className="h-4 w-4 mr-2" />
      )}
      {isSyncing ? "Syncing..." : "Sync Data"}
    </Button>
  );
}
