"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getPhotoUrl } from "@/lib/photo-utils";

const ALL_FORMS = "__all__";
const ALL_STATUS = "__all__";

interface GeoJsonFeature {
  type: "Feature";
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: Record<string, unknown>;
}

const STATUS_COLOR: Record<string, string> = {
  PENDING: "#f97316",
  APPROVED: "#16a34a",
  REJECTED: "#dc2626",
  REVISION: "#2563eb",
  DRAFT: "#6b7280",
};

const HIDDEN_PROPS = new Set(["id"]);

function isPhotoValue(value: unknown): value is string {
  return typeof value === "string" && (value.startsWith("/api/photos/") || value.startsWith("data:image/"));
}

export function PetaSubmission({
  projectSlug,
  forms,
}: {
  projectSlug: string;
  forms: { id: string; name: string }[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [formId, setFormId] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    mapRef.current = new maplibregl.Map({
      container: containerRef.current,
      style: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
      center: [117.0, 3.3],
      zoom: 8,
    });
    mapRef.current.addControl(new maplibregl.NavigationControl(), "top-right");
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const params = new URLSearchParams({ format: "geojson" });
    if (formId && formId !== ALL_FORMS) params.set("formId", formId);
    if (status && status !== ALL_STATUS) params.set("status", status);

    fetch(`/api/kegiatan/${projectSlug}/export?${params.toString()}`)
      .then((res) => res.json())
      .then((geojson: { features: GeoJsonFeature[] }) => {
        markersRef.current.forEach((m) => m.remove());
        markersRef.current = [];
        setCount(geojson.features.length);

        for (const feature of geojson.features) {
          const [lng, lat] = feature.geometry.coordinates;
          const el = document.createElement("div");
          el.style.width = "14px";
          el.style.height = "14px";
          el.style.borderRadius = "50%";
          el.style.border = "2px solid white";
          el.style.boxShadow = "0 0 2px rgba(0,0,0,0.5)";
          el.style.backgroundColor = STATUS_COLOR[feature.properties.status as string] ?? "#6b7280";
          el.style.cursor = "pointer";
          el.addEventListener("click", () => setSelected(feature.properties));

          const marker = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
          markersRef.current.push(marker);
        }

        if (geojson.features.length > 0) {
          const bounds = new maplibregl.LngLatBounds();
          geojson.features.forEach((f) => bounds.extend(f.geometry.coordinates));
          map.fitBounds(bounds, { padding: 60, maxZoom: 15, duration: 480 });
        }
      });
  }, [projectSlug, formId, status]);

  return (
    <div className="flex flex-1 flex-col gap-3 p-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Form</label>
          <Select value={formId || ALL_FORMS} onValueChange={(v) => setFormId(v === ALL_FORMS ? "" : v)}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_FORMS}>Semua form</SelectItem>
              {forms.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Status</label>
          <Select value={status || ALL_STATUS} onValueChange={(v) => setStatus(v === ALL_STATUS ? "" : v)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STATUS}>Semua status</SelectItem>
              {Object.keys(STATUS_COLOR).map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {count != null && <p className="text-sm text-muted-foreground">{count} titik</p>}
      </div>

      <div className="relative flex-1 overflow-hidden rounded-md border">
        <div ref={containerRef} className="h-full w-full" />

        {selected && (
          <div className="absolute top-3 right-3 flex max-h-[calc(100%-1.5rem)] w-72 flex-col gap-2 overflow-y-auto rounded-md border bg-background p-4 shadow-lg">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Detail Submission</p>
              <Button size="icon" variant="ghost" className="size-6" onClick={() => setSelected(null)} aria-label="Tutup">
                <X className="size-4" />
              </Button>
            </div>
            <dl className="flex flex-col gap-2 text-sm">
              {Object.entries(selected)
                .filter(([key]) => !HIDDEN_PROPS.has(key) && !key.startsWith("_"))
                .map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-xs text-muted-foreground">{key}</dt>
                    {isPhotoValue(value) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={getPhotoUrl(value)} alt={key} className="mt-1 h-24 w-24 rounded-md border object-cover" />
                    ) : (
                      <dd className="truncate">{String(value ?? "-")}</dd>
                    )}
                  </div>
                ))}
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}
