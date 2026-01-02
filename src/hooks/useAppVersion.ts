"use client";

/**
 * useAppVersion Hook
 * 
 * Hook untuk mengelola versi aplikasi dan mendeteksi update.
 * Membantu menghindari bug setelah deploy dengan:
 * 1. Mendeteksi perubahan versi
 * 2. Membersihkan cache jika versi berubah
 * 3. Memaksa reload untuk mendapatkan asset terbaru
 */

import { useEffect, useState, useCallback } from "react";

// Versi aplikasi - update setiap deploy
// Format: YYYY.MM.DD.build (contoh: 2026.01.02.1)
const APP_VERSION = "2026.01.02.1";
const VERSION_KEY = "sigura-app-version";

interface VersionState {
    currentVersion: string;
    storedVersion: string | null;
    needsUpdate: boolean;
}

export function useAppVersion() {
    const [state, setState] = useState<VersionState>({
        currentVersion: APP_VERSION,
        storedVersion: null,
        needsUpdate: false,
    });

    useEffect(() => {
        if (typeof window === "undefined") return;

        const storedVersion = localStorage.getItem(VERSION_KEY);
        const needsUpdate = storedVersion !== null && storedVersion !== APP_VERSION;

        setState({
            currentVersion: APP_VERSION,
            storedVersion,
            needsUpdate,
        });

        // Auto-update version on first visit or after update
        if (!storedVersion || needsUpdate) {
            // Perform cleanup
            clearOldCaches().then(() => {
                localStorage.setItem(VERSION_KEY, APP_VERSION);
                if (needsUpdate) {
                    console.log(`[SIGURA] App updated: ${storedVersion} -> ${APP_VERSION}`);
                }
            });
        }
    }, []);

    /**
     * Force clear semua cache dan reload halaman
     */
    const forceUpdate = useCallback(async () => {
        await clearOldCaches();
        localStorage.setItem(VERSION_KEY, APP_VERSION);

        // Force reload without cache
        window.location.reload();
    }, []);

    return {
        ...state,
        forceUpdate,
    };
}

/**
 * Clear semua cache yang digunakan aplikasi
 */
async function clearOldCaches(): Promise<void> {
    try {
        // 1. Unregister semua Service Worker
        if ("serviceWorker" in navigator) {
            const registrations = await navigator.serviceWorker.getRegistrations();
            await Promise.all(
                registrations.map((reg) => reg.unregister())
            );
            console.log("[SIGURA] Service Workers unregistered");
        }

        // 2. Clear Cache Storage
        if ("caches" in window) {
            const cacheNames = await caches.keys();
            await Promise.all(
                cacheNames.map((name) => caches.delete(name))
            );
            console.log("[SIGURA] Caches cleared:", cacheNames);
        }

        // 3. Clear app-specific localStorage (keep auth)
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && !key.startsWith("next-auth") && key !== VERSION_KEY) {
                if (key.startsWith("sigura-") || key.startsWith("map-")) {
                    keysToRemove.push(key);
                }
            }
        }
        keysToRemove.forEach((key) => localStorage.removeItem(key));

        console.log("[SIGURA] Cache cleanup completed");
    } catch (error) {
        console.error("[SIGURA] Cache cleanup error:", error);
    }
}

/**
 * Export untuk penggunaan langsung
 */
export { APP_VERSION, clearOldCaches };
