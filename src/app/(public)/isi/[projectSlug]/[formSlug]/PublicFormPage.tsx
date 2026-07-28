"use client";

import { useCallback, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import type { RJSFSchema, UiSchema } from "@rjsf/utils";
import { Loader2, MapPin, RefreshCw, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormRenderer } from "@/modules/forms/components/FormRenderer";
import { useGeolocation } from "@/hooks/useGeolocation";

const LocationPicker = dynamic(
  () => import("@/modules/submissions/components/LocationPicker").then((m) => m.LocationPicker),
  { ssr: false, loading: () => <div className="h-64 w-full animate-pulse rounded-md bg-muted" /> }
);

interface PublicFormPageProps {
  projectSlug: string;
  formSlug: string;
  formVersionId: string;
  formName: string;
  projectName: string;
  schema: RJSFSchema;
  uiSchema?: UiSchema;
  locationMode: "required" | "optional" | "none";
}

export function PublicFormPage({
  projectSlug,
  formSlug,
  formVersionId,
  formName,
  projectName,
  schema,
  uiSchema,
  locationMode,
}: PublicFormPageProps) {
  const geo = useGeolocation(locationMode !== "none");
  const [manualCoords, setManualCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [areaVersionCode, setAreaVersionCode] = useState<string>();
  const onAreaVersionResolved = useCallback((versionCode: string) => setAreaVersionCode(versionCode), []);
  const formContext = useMemo(() => ({ onAreaVersionResolved }), [onAreaVersionResolved]);

  const lat = manualCoords?.lat ?? geo.latitude;
  const lng = manualCoords?.lng ?? geo.longitude;
  const hasCoords = lat != null && lng != null;

  async function onSubmit(answers: Record<string, unknown>) {
    if (locationMode === "required" && !hasCoords) {
      toast.error("Lokasi wajib diisi — aktifkan GPS lalu coba lagi");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formVersionId,
          projectSlug,
          formSlug,
          answers,
          areaVersionCode,
          latitude: lat ?? undefined,
          longitude: lng ?? undefined,
          accuracy: geo.accuracy ?? undefined,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body.error ?? "Gagal mengirim, coba lagi");
        return;
      }
      setDone(true);
    } catch {
      toast.error("Gagal terhubung ke server — cek koneksi internet");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <Card className="max-w-sm text-center">
          <CardContent className="flex flex-col items-center gap-3 pt-6">
            <CheckCircle2 className="size-12 text-green-600" />
            <p className="font-semibold">Terima kasih!</p>
            <p className="text-sm text-muted-foreground">Data Anda sudah kami terima dan akan diverifikasi.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-background">
      <div className="mx-auto flex max-w-lg flex-col gap-4 p-4 pb-24">
        <div>
          <p className="text-sm text-muted-foreground">{projectName}</p>
          <h1 className="text-xl font-bold">{formName}</h1>
        </div>

        {locationMode !== "none" && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <MapPin className="size-4" />
                Lokasi
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {geo.status === "loading" && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  Mendapatkan lokasi GPS…
                </p>
              )}
              {(geo.status === "denied" || geo.status === "error") && (
                <div className="flex flex-col gap-2">
                  <p className="text-sm text-destructive">
                    {geo.status === "denied" ? "Izin lokasi ditolak." : "Gagal mendapatkan lokasi."}{" "}
                    {locationMode === "optional" && "Anda tetap bisa lanjut mengisi form."}
                  </p>
                  <Button type="button" variant="outline" size="sm" className="w-fit" onClick={geo.request}>
                    <RefreshCw className="size-4" />
                    Coba lagi
                  </Button>
                </div>
              )}
              {hasCoords && (
                <LocationPicker
                  latitude={lat!}
                  longitude={lng!}
                  onChange={(newLat, newLng) => setManualCoords({ lat: newLat, lng: newLng })}
                />
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="pt-6">
            <FormRenderer
              schema={schema}
              uiSchema={uiSchema}
              submitting={submitting}
              submitLabel={submitting ? "Mengirim..." : "Kirim"}
              formContext={formContext}
              onSubmit={onSubmit}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
