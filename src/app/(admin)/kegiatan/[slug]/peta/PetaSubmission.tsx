"use client";

import { useEffect, useState, type ReactNode } from "react";
import maplibregl from "maplibre-gl";
import { X } from "lucide-react";
import { toast } from "sonner";
import { useBaseMap } from "@/hooks/useBaseMap";
import { StatusLabel } from "@/components/StatusLabel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STATUS, statusEntry } from "@/lib/labels";
import { getPhotoUrl } from "@/lib/photo-utils";

const ALL_FORMS = "__all__";
const ALL_STATUS = "__all__";

interface GeoJsonFeature {
  type: "Feature";
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: Record<string, unknown>;
}

/** Status submission → kunci warna status di mapPalette. */
const STATUS_TONE = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  REVISION: "revised",
  DRAFT: "draft",
} as const;

const HIDDEN_PROPS = new Set(["id", "status"]);

/** Kolom bawaan ekspor; sisanya kunci field form, tampil apa adanya. */
const META_LABEL: Record<string, string> = { form: "Form", version: "Versi", createdAt: "Dibuat", areaCode: "Wilayah" };

function isPhotoValue(value: unknown): value is string {
  return typeof value === "string" && (value.startsWith("/api/photos/") || value.startsWith("data:image/"));
}

export function PetaSubmission({
  projectSlug,
  forms,
  tabs,
}: {
  projectSlug: string;
  forms: { id: string; name: string }[];
  tabs: ReactNode;
}) {
  const { container, map, palette } = useBaseMap({ center: [117.0, 3.3], zoom: 6.5 });
  const [formId, setFormId] = useState(ALL_FORMS);
  const [status, setStatus] = useState(ALL_STATUS);
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const [features, setFeatures] = useState<GeoJsonFeature[] | null>(null);

  useEffect(() => {
    const params = new URLSearchParams({ format: "geojson" });
    if (formId !== ALL_FORMS) params.set("formId", formId);
    if (status !== ALL_STATUS) params.set("status", status);

    const controller = new AbortController();
    fetch(`/api/kegiatan/${projectSlug}/export?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((geojson: { features: GeoJsonFeature[] }) => setFeatures(geojson.features))
      .catch((error: Error) => {
        if (error.name !== "AbortError") toast.error("Gagal memuat titik submission", { description: error.message });
      });
    return () => controller.abort();
  }, [projectSlug, formId, status]);

  useEffect(() => {
    if (!map || !features?.length) return;
    const bounds = new maplibregl.LngLatBounds();
    features.forEach((f) => bounds.extend(f.geometry.coordinates));
    map.fitBounds(bounds, { padding: 60, maxZoom: 15, duration: 480 });
  }, [map, features]);

  useEffect(() => {
    if (!map || !features) return;
    const markers = features.map((feature) => {
      const value = String(feature.properties.status);
      const el = document.createElement("button");
      el.type = "button";
      el.setAttribute("aria-label", `Submission ${statusEntry("submission", value).label}`);
      el.className = "size-4 cursor-pointer rounded-full border-2";
      el.style.borderColor = palette.ring;
      el.style.backgroundColor = palette.status[STATUS_TONE[value as keyof typeof STATUS_TONE] ?? "draft"];
      el.addEventListener("click", () => setSelected(feature.properties));
      return new maplibregl.Marker({ element: el }).setLngLat(feature.geometry.coordinates).addTo(map);
    });
    return () => markers.forEach((marker) => marker.remove());
  }, [map, features, palette]);

  return (
    <>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3 border-b p-4 sm:px-6">
        {tabs}
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-2">
            <Label htmlFor="peta-form">Form</Label>
            <Select value={formId} onValueChange={setFormId}>
              <SelectTrigger id="peta-form" className="w-44">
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
          <div className="flex items-center gap-2">
            <Label htmlFor="peta-status">Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="peta-status" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_STATUS}>Semua status</SelectItem>
                {Object.entries(STATUS.submission).map(([value, { label }]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="relative min-h-80 flex-1">
        <div ref={container} className="absolute! inset-0" />

        <div className="absolute left-3 border border-foreground bg-card p-3 text-xs max-sm:top-3 sm:bottom-3">
          <p className="font-medium" aria-live="polite">
            {features ? `${features.length.toLocaleString("id-ID")} titik` : "Memuat..."}
          </p>
          <ul className="mt-2 list-none space-y-1 p-0">
            {Object.entries(STATUS_TONE).map(([value, tone]) => (
              <li key={value} className="mt-0 flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: palette.status[tone] }} />
                {statusEntry("submission", value).label}
              </li>
            ))}
          </ul>
        </div>

        {selected && (
          <div className="absolute top-3 right-3 z-10 flex max-h-[calc(100%-1.5rem)] w-72 max-w-[calc(100%-1.5rem)] flex-col gap-3 overflow-y-auto border border-foreground bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <StatusLabel kind="submission" status={String(selected.status)} />
              <Button size="icon-sm" variant="ghost" onClick={() => setSelected(null)} aria-label="Tutup">
                <X />
              </Button>
            </div>
            <dl className="flex flex-col gap-2 text-sm">
              {Object.entries(selected)
                .filter(([key]) => !HIDDEN_PROPS.has(key) && !key.startsWith("_"))
                .map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-xs text-muted-foreground">{META_LABEL[key] ?? key}</dt>
                    {isPhotoValue(value) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={getPhotoUrl(value)} alt={key} className="mt-1 size-24 border object-cover" />
                    ) : (
                      <dd className="break-words">{key === "createdAt" ? new Date(String(value)).toLocaleString("id-ID") : String(value ?? "-")}</dd>
                    )}
                  </div>
                ))}
            </dl>
          </div>
        )}
      </div>
    </>
  );
}
