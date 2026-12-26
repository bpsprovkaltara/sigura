"use client";

/**
 * VersionChecker Component
 * 
 * Komponen yang mengecek versi aplikasi dan membersihkan cache
 * jika ada update. Ditampilkan sebagai banner jika ada pembaruan.
 */

import { useState } from "react";
import { useAppVersion } from "@/hooks/useAppVersion";
import { RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function VersionChecker() {
    const { needsUpdate, currentVersion, forceUpdate } = useAppVersion();
    const [dismissed, setDismissed] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);

    if (!needsUpdate || dismissed) return null;

    const handleRefresh = async () => {
        setIsRefreshing(true);
        await forceUpdate();
    };

    return (
        <div className="fixed top-0 left-0 right-0 z-[9999] bg-primary text-white px-4 py-2 shadow-lg animate-in fade-in-0 slide-in-from-top-2 duration-base ease-out">
            <div className="flex items-center justify-between max-w-2xl mx-auto">
                <div className="flex items-center gap-2 text-sm">
                    <RefreshCw className="h-4 w-4" />
                    <span>Versi baru tersedia ({currentVersion})</span>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        size="sm"
                        variant="secondary"
                        onClick={handleRefresh}
                        disabled={isRefreshing}
                        className="h-7 text-xs"
                    >
                        {isRefreshing ? "Memperbarui..." : "Perbarui Sekarang"}
                    </Button>
                    <button
                        onClick={() => setDismissed(true)}
                        className="p-1 hover:bg-primary-foreground/20 rounded transition-colors duration-fast ease-out"
                        aria-label="Tutup"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            </div>
        </div>
    );
}
