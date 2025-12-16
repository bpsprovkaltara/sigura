"use client";

/**
 * SyncButton Component
 *
 * Tombol untuk menyinkronkan data usaha dari IndexedDB (local) ke server.
 * Menampilkan status sinkronisasi (idle/syncing/success/error).
 *
 * Flow sinkronisasi:
 * 1. Ambil data yang belum ter-sync dari IndexedDB
 * 2. Kirim ke endpoint /api/businesses/sync
 * 3. Update flag isSynced pada data lokal
 *
 * @component
 * @example
 * <SyncButton />
 */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Cloud, CloudOff, Loader2 } from "lucide-react";
import { db } from "@/lib/db";
import { useSession } from "next-auth/react";

/** Status sinkronisasi */
type SyncStatus = "idle" | "success" | "error";

export function SyncButton() {
    const [isSyncing, setIsSyncing] = useState(false);
    const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
    const { data: session } = useSession();

    /**
     * Handler untuk memulai proses sinkronisasi
     * Hanya dapat dijalankan jika user sudah login
     */
    const handleSync = async () => {
        // Validasi session
        if (!session) {
            alert("Anda harus login untuk sinkronisasi");
            return;
        }

        setIsSyncing(true);
        setSyncStatus("idle");

        try {
            // Ambil data yang belum ter-sync dari IndexedDB
            const unsyncedBusinesses = await db.businesses
                .filter((business) => !business.isSynced)
                .toArray();

            // Jika tidak ada data untuk di-sync
            if (unsyncedBusinesses.length === 0) {
                alert("Tidak ada data untuk disinkronkan");
                setIsSyncing(false);
                return;
            }

            // Kirim ke server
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
                        photoBlob: business.photo,
                        slsCode: business.slsCode ?? null,
                        createdAt: business.createdAt,
                    })),
                }),
            });

            if (!response.ok) {
                throw new Error("Gagal sinkronisasi");
            }

            const result = await response.json();

            // Update flag isSynced di IndexedDB
            for (const syncedBusiness of result.syncedBusinesses) {
                await db.businesses.update(syncedBusiness.localId, {
                    isSynced: true,
                    syncedAt: new Date(),
                });
            }

            setSyncStatus("success");
            alert(
                `Berhasil sinkronisasi ${result.synced} data${
                    result.errors > 0 ? `, ${result.errors} error` : ""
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

    /**
     * Render icon berdasarkan status sinkronisasi
     */
    const renderIcon = () => {
        if (isSyncing) {
            return <Loader2 className="h-4 w-4 mr-2 animate-spin" />;
        }
        if (syncStatus === "error") {
            return <CloudOff className="h-4 w-4 mr-2 text-red-500" />;
        }
        return <Cloud className="h-4 w-4 mr-2" />;
    };

    return (
        <Button
            size="sm"
            variant="ghost"
            onClick={handleSync}
            disabled={isSyncing}
            className={`shadow-lg bg-white/90 backdrop-blur text-primary border border-orange-100 hover:bg-accent hover:text-primary-foreground transition-all duration-300 rounded-full px-4 ${
                syncStatus === "success" ? "ring-2 ring-accent" : ""
            }`}
        >
            {renderIcon()}
            {isSyncing ? "Syncing..." : "Sync Data"}
        </Button>
    );
}
