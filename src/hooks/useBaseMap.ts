"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useTheme } from "next-themes";
import { createMapStyle, mapPalette } from "@/components/patterns/map-style";

interface BaseMapOptions {
  center: [number, number];
  zoom: number;
  /** `false` untuk peta latar yang tidak boleh menahan gulir halaman. */
  interactive?: boolean;
}

const noSubscribe = () => () => {};

/**
 * Peta dasar desain sistem yang mengikuti tema. setStyle membuang lapisan data, jadi pasang
 * ulang lapisan saat `loaded` berganti; nilainya null selama gaya tema baru belum selesai dimuat.
 * `map` tetap sama selama komponen hidup, untuk marker, event, dan fitBounds.
 */
export function useBaseMap({ center, zoom, interactive = true }: BaseMapOptions) {
  // Server tidak tahu tema; render pertama memakai terang supaya hidrasi cocok.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const dark = useTheme().resolvedTheme === "dark" && mounted;
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const initial = useRef({ center, zoom, interactive });
  const [ready, setReady] = useState<{ map: maplibregl.Map; dark: boolean } | null>(null);

  useEffect(() => {
    if (!container.current) return;
    const element = container.current;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({ container: element, ...initial.current });
    } catch {
      // Tanpa WebGL MapLibre melempar galat, dan tanpa ini seluruh halaman ikut gagal.
      const note = document.createElement("p");
      note.className = "flex h-full items-center justify-center bg-muted p-6 text-center text-sm text-muted-foreground";
      note.textContent =
        "Peta tidak dapat ditampilkan karena akselerasi grafis (WebGL) tidak aktif di peramban ini. Aktifkan melalui pengaturan peramban, lalu muat ulang halaman.";
      element.replaceChildren(note);
      return () => element.replaceChildren();
    }
    if (initial.current.interactive) map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mounted) return;
    const onLoad = () => setReady({ map, dark });
    map.once("style.load", onLoad);
    map.setStyle(createMapStyle({ dark }) as unknown as maplibregl.StyleSpecification, { diff: false });
    return () => {
      map.off("style.load", onLoad);
    };
  }, [dark, mounted]);

  return { container, map: ready?.map, loaded: ready?.dark === dark ? ready : null, palette: mapPalette(dark) };
}
