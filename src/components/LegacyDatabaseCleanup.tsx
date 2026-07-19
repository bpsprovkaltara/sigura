"use client";

import { useEffect } from "react";

const CLEANUP_MARKER = "sigura:v1-db-cleaned";

export function LegacyDatabaseCleanup() {
  useEffect(() => {
    if (localStorage.getItem(CLEANUP_MARKER) === "1") return;

    const request = indexedDB.deleteDatabase("SiguraDB");
    request.onsuccess = () => localStorage.setItem(CLEANUP_MARKER, "1");
    request.onerror = () => console.warn("Database lokal SIGURA v1 belum dapat dihapus");
    request.onblocked = () => console.warn("Tutup tab SIGURA lama untuk menyelesaikan pembersihan database v1");
  }, []);

  return null;
}
