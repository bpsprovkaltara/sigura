"use client";

import { useCallback, useEffect, useState } from "react";

export interface GeolocationState {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  status: "idle" | "loading" | "ready" | "denied" | "error";
  errorMessage: string | null;
}

/** GPS auto-request ringan (native browser API, tanpa maplibre) — dipakai halaman publik F2. */
export function useGeolocation(autoRequest = true) {
  const [state, setState] = useState<GeolocationState>({
    latitude: null,
    longitude: null,
    accuracy: null,
    status: "idle",
    errorMessage: null,
  });

  const request = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setState((s) => ({ ...s, status: "error", errorMessage: "Perangkat tidak mendukung GPS" }));
      return;
    }
    setState((s) => ({ ...s, status: "loading" }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setState({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          status: "ready",
          errorMessage: null,
        });
      },
      (err) => {
        setState((s) => ({
          ...s,
          status: err.code === err.PERMISSION_DENIED ? "denied" : "error",
          errorMessage: err.message,
        }));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, []);

  useEffect(() => {
    if (!autoRequest) return;

    const timer = window.setTimeout(() => request(), 0);
    return () => window.clearTimeout(timer);
  }, [autoRequest, request]);

  return { ...state, request };
}
