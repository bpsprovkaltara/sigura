"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import type { RJSFSchema, UiSchema } from "@rjsf/utils";
import { Loader2, MapPin, RefreshCw, CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormRenderer } from "@/modules/forms/components/FormRenderer";
import { OutboxAreaWidget, OutboxPhotoWidget } from "@/modules/forms/components/widgets";
import { useGeolocation } from "@/hooks/useGeolocation";
import { outboxDb } from "@/lib/outbox-db";

const LocationPicker = dynamic(
  () => import("@/modules/submissions/components/LocationPicker").then((m) => m.LocationPicker),
  { ssr: false, loading: () => <div className="h-64 w-full animate-pulse rounded-md bg-muted" /> }
);

interface EnumeratorFormPageProps {
  projectSlug: string;
  formSlug: string;
  formVersionId: string;
  ownerUserId: string;
  formName: string;
  projectName: string;
  schema: RJSFSchema;
  uiSchema?: UiSchema;
  locationMode: "required" | "optional" | "none";
}

export function EnumeratorFormPage({
  projectSlug,
  formSlug,
  formVersionId,
  ownerUserId,
  formName,
  projectName,
  schema,
  uiSchema,
  locationMode,
}: EnumeratorFormPageProps) {
  const router = useRouter();
  const geo = useGeolocation(locationMode !== "none");
  const [manualCoords, setManualCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [areaVersionCode, setAreaVersionCode] = useState<string>();

  const lat = manualCoords?.lat ?? geo.latitude;
  const lng = manualCoords?.lng ?? geo.longitude;
  const hasCoords = lat != null && lng != null;
  const onAreaVersionResolved = useCallback((versionCode: string) => setAreaVersionCode(versionCode), []);
  const formContext = useMemo(
    () => ({ geoReady: hasCoords, onAreaVersionResolved }),
    [hasCoords, onAreaVersionResolved]
  );

  useEffect(() => {
    void outboxDb.formCache.put({
      formVersionId,
      ownerUserId,
      projectSlug,
      formSlug,
      formName,
      projectName,
      schema,
      uiSchema,
      locationMode,
      cachedAt: new Date(),
    });
  }, [formVersionId, ownerUserId, projectSlug, formSlug, formName, projectName, schema, uiSchema, locationMode]);

  async function onSubmit(answers: Record<string, unknown>) {
    if (locationMode === "required" && !hasCoords) {
      toast.error("Lokasi wajib diisi — aktifkan GPS lalu coba lagi");
      return;
    }

    setSaving(true);
    try {
      await outboxDb.pendingSubmissions.add({
        clientSubmissionId: crypto.randomUUID(),
        ownerUserId,
        formVersionId,
        projectSlug,
        formSlug,
        answers,
        areaVersionCode,
        latitude: lat ?? undefined,
        longitude: lng ?? undefined,
        accuracy: geo.accuracy ?? undefined,
        createdAt: new Date(),
        syncStatus: "pending",
      });
      setDone(true);
    } catch {
      toast.error("Gagal menyimpan ke penyimpanan lokal");
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <Card className="max-w-sm text-center animate-in fade-in-0 duration-base ease-out">
          <CardContent className="flex flex-col items-center gap-3 pt-6">
            <CloudOff className="size-12 text-orange-500" />
            <p className="font-semibold">Tersimpan offline</p>
            <p className="text-sm text-muted-foreground">
              Data akan dikirim otomatis saat Anda tekan Sync di halaman lapangan.
            </p>
            <Button variant="outline" onClick={() => router.push("/lapangan")}>
              Kembali ke Daftar Form
            </Button>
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
                <p className="flex items-center gap-2 text-sm text-muted-foreground animate-in fade-in-0 duration-base ease-out">
                  <Loader2 className="size-4 animate-spin" />
                  Mendapatkan lokasi GPS…
                </p>
              )}
              {(geo.status === "denied" || geo.status === "error") && (
                <div className="flex flex-col gap-2 animate-in fade-in-0 duration-base ease-out">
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
              submitting={saving}
              submitLabel={saving ? "Menyimpan..." : "Simpan (Offline)"}
              widgets={{ PhotoWidget: OutboxPhotoWidget, AreaWidget: OutboxAreaWidget }}
              formContext={formContext}
              onSubmit={onSubmit}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
