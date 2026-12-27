"use client";

import { useEffect } from "react";
import { saveFieldPages } from "@/lib/offline-pages";

export function OfflinePages({ userId, urls }: { userId: string; urls: string[] }) {
  useEffect(() => {
    // sw.js hanya dibuat oleh build produksi.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    saveFieldPages(userId, urls).catch((error) => console.warn("[SIGURA] Halaman lapangan belum tersimpan:", error));
  }, [userId, urls]);

  return null;
}
