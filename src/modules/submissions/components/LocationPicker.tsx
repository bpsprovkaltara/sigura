"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import { useBaseMap } from "@/hooks/useBaseMap";

interface LocationPickerProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
}

/** Peta ringan pin-geser presisi — di-lazy-load (next/dynamic ssr:false) supaya bundle awal halaman publik tetap kecil. */
export function LocationPicker({ latitude, longitude, onChange }: LocationPickerProps) {
  const { container, map, palette } = useBaseMap({ center: [longitude, latitude], zoom: 16 });
  const positionRef = useRef<[number, number]>([longitude, latitude]);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!map) return;
    const marker = new maplibregl.Marker({ draggable: true, color: palette.status.approved })
      .setLngLat(positionRef.current)
      .addTo(map);
    marker.on("dragend", () => {
      const { lat, lng } = marker.getLngLat();
      positionRef.current = [lng, lat];
      onChangeRef.current(lat, lng);
    });
    return () => {
      marker.remove();
    };
  }, [map, palette]);

  return (
    <div className="flex flex-col gap-1.5">
      <div ref={container} className="h-64 w-full border border-input" />
      <p className="text-xs text-muted-foreground">Geser pin untuk memperbaiki posisi.</p>
    </div>
  );
}
