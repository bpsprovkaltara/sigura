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
    const map = new maplibregl.Map({ container: container.current, ...initial.current });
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
