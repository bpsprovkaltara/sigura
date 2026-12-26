"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import maplibregl from "maplibre-gl";
import { toast } from "sonner";
import { Lock, Shapes, Upload } from "lucide-react";
import { useBaseMap } from "@/hooks/useBaseMap";
import { MAP_LABEL_LAYER } from "@/components/patterns/map-style";
import { statusEntry } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/EmptyState";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageContainer } from "@/components/layout/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    gisPost,
    KABUPATEN,
    POLYGON_LAYERS,
    usePolygonPreview,
    useVersionDetail,
    useVersions,
    type PolygonLayer,
    type SlotView,
} from "@/lib/gis-client";

const SOURCE_ID = "polygon-preview";

export default function PolygonPage() {
    const versions = useVersions();
    const [selected, setSelected] = useState<string | null>(null);

    // Diturunkan, bukan disinkronkan lewat effect.
    const version =
        selected ??
        versions.data?.find((entry) => entry.status === "DRAFT")?.code ??
        versions.data?.find((entry) => entry.status === "ACTIVE")?.code ??
        versions.data?.[0]?.code ??
        null;

    const detail = useVersionDetail(version);
    const slots = detail.data?.slots.filter((slot) => slot.dataset === "POLYGON") ?? [];
    const isDraft = detail.data?.version.status === "DRAFT";

    return (
        <PageContainer
            title="Polygon"
            description="Satu paket per kabupaten/kota. Sub-SLS dan BS 2020 wajib, BS 2010 opsional."
            action={
                versions.data && versions.data.length > 0 && (
                    <Select value={version ?? undefined} onValueChange={setSelected}>
                        <SelectTrigger className="w-48">
                            <SelectValue placeholder="Pilih versi" />
                        </SelectTrigger>
                        <SelectContent>
                            {versions.data.map((entry) => (
                                <SelectItem key={entry.id} value={entry.code}>
                                    {entry.code} ({statusEntry("versi", entry.status).label})
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )
            }
        >

                {!version ? (
                    <EmptyState
                        icon={Shapes}
                        title="Belum ada versi"
                        description="Buat versi di dashboard Master Wilkerstat lebih dulu."
                    />
                ) : detail.isLoading ? (
                    <Skeleton className="h-64 w-full" />
                ) : (
                    <div className="grid gap-4 lg:grid-cols-2">
                        {KABUPATEN.map((kab) => (
                            <KabupatenCard
                                key={kab.code}
                                version={version}
                                kabCode={kab.code}
                                kabName={kab.name}
                                slot={slots.find((entry) => entry.scopeCode === kab.code)}
                                isDraft={Boolean(isDraft)}
                            />
                        ))}
                    </div>
                )}
        </PageContainer>
    );
}

function KabupatenCard({
    version,
    kabCode,
    kabName,
    slot,
    isDraft,
}: {
    version: string;
    kabCode: string;
    kabName: string;
    slot: SlotView | undefined;
    isDraft: boolean;
}) {
    const queryClient = useQueryClient();
    const [layer, setLayer] = useState<PolygonLayer>("SUB_SLS");
    const locked = slot?.locked ?? false;

    const upload = useMutation({
        mutationFn: (form: FormData) =>
            gisPost<{ stats: { featureCount: number } }>(
                `/wilkerstat/versions/${version}/polygon/${kabCode}`,
                form
            ),
        onSuccess: (result) => {
            toast.success(`Paket ${kabName} diimpor`, {
                description: `${result.stats.featureCount} feature`,
            });
            queryClient.invalidateQueries({ queryKey: ["gis"] });
        },
        onError: (error: Error) => toast.error(`Impor ${kabName} gagal`, { description: error.message }),
    });

    const layerStats = (slot?.stats as { layers?: Record<string, { count: number }> } | null)?.layers;

    return (
        <Card variant="surface">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    {kabCode} — {kabName}
                    {slot?.present ? (
                        <Badge variant="secondary">{slot.rowCount?.toLocaleString("id-ID")} feature</Badge>
                    ) : locked ? (
                        <Badge variant="outline">
                            <Lock />
                            terkunci
                        </Badge>
                    ) : (
                        <Badge variant="outline">kosong</Badge>
                    )}
                </CardTitle>
                <CardDescription>
                    {locked
                        ? slot?.lockReason
                        : layerStats
                          ? Object.entries(layerStats)
                                .map(([name, value]) => `${name} ${value.count}`)
                                .join(" · ")
                          : "Belum ada paket untuk versi ini."}
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {isDraft && !locked && (
                    <form
                        className="space-y-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            const form = new FormData(event.currentTarget);
                            const subSls = form.get("subSls");
                            const bs2020 = form.get("bs2020");
                            if (!(subSls instanceof File) || subSls.size === 0) {
                                toast.error("File Sub SLS wajib diunggah");
                                return;
                            }
                            if (!(bs2020 instanceof File) || bs2020.size === 0) {
                                toast.error("File BS 2020 wajib diunggah");
                                return;
                            }
                            // Field kosong dibuang supaya BS 2010 benar-benar opsional.
                            for (const key of ["bs2010"]) {
                                const value = form.get(key);
                                if (!(value instanceof File) || value.size === 0) form.delete(key);
                            }
                            upload.mutate(form);
                        }}
                    >
                        <div className="grid gap-2 sm:grid-cols-3">
                            <div className="space-y-1">
                                <Label htmlFor={`subSls-${kabCode}`}>Sub SLS *</Label>
                                <Input id={`subSls-${kabCode}`} name="subSls" type="file" accept=".geojson,.json" />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor={`bs2020-${kabCode}`}>BS 2020 *</Label>
                                <Input id={`bs2020-${kabCode}`} name="bs2020" type="file" accept=".geojson,.json" />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor={`bs2010-${kabCode}`}>BS 2010</Label>
                                <Input id={`bs2010-${kabCode}`} name="bs2010" type="file" accept=".geojson,.json" />
                            </div>
                        </div>
                        <Button type="submit" size="sm" loading={upload.isPending}>
                            {!upload.isPending && <Upload />}
                            {slot?.present ? "Impor ulang paket" : "Impor paket"}
                        </Button>
                    </form>
                )}

                {slot?.present && (
                    <div className="space-y-2">
                        <Select value={layer} onValueChange={(value) => setLayer(value as PolygonLayer)}>
                            <SelectTrigger className="w-44">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {POLYGON_LAYERS.map((name) => (
                                    <SelectItem key={name} value={name}>
                                        {name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <PolygonPreview version={version} kabCode={kabCode} layer={layer} />
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

function PolygonPreview({
    version,
    kabCode,
    layer,
}: {
    version: string;
    kabCode: string;
    layer: PolygonLayer;
}) {
    const { container, map, loaded, palette } = useBaseMap({ center: [117.4, 3.6], zoom: 6 });
    const preview = usePolygonPreview(version, kabCode, layer);

    // Bergantung pada `loaded`, bukan `map`: ganti tema membuang source dan lapisan.
    useEffect(() => {
        const data = preview.data;
        if (!loaded || !data) return;
        const source = loaded.map.getSource<maplibregl.GeoJSONSource>(SOURCE_ID);
        if (source) {
            source.setData(data);
            return;
        }
        loaded.map.addSource(SOURCE_ID, { type: "geojson", data });
        loaded.map.addLayer(
            {
                id: `${SOURCE_ID}-fill`,
                type: "fill",
                source: SOURCE_ID,
                paint: { "fill-color": palette.status.approved, "fill-opacity": 0.2 },
            },
            MAP_LABEL_LAYER
        );
        loaded.map.addLayer(
            {
                id: `${SOURCE_ID}-line`,
                type: "line",
                source: SOURCE_ID,
                paint: { "line-color": palette.status.approved, "line-width": 1 },
            },
            MAP_LABEL_LAYER
        );
    }, [loaded, palette, preview.data]);

    useEffect(() => {
        const bounds = preview.data && boundsOf(preview.data);
        if (map && bounds) map.fitBounds(bounds, { padding: 24, maxZoom: 13, duration: 0 });
    }, [map, preview.data]);

    return (
        <div className="space-y-2">
            <div ref={container} className="h-64 w-full border border-input" />
            {preview.error && (
                <p className="text-xs text-muted-foreground">
                    Pratinjau tidak tersedia: {(preview.error as Error).message}
                </p>
            )}
        </div>
    );
}

/** Bounding box seluruh feature — cukup menelusuri posisi, tanpa dependency tambahan. */
function boundsOf(collection: GeoJSON.FeatureCollection): maplibregl.LngLatBounds | null {
    const bounds = new maplibregl.LngLatBounds();
    let has = false;
    for (const feature of collection.features) {
        const geometry = feature.geometry;
        if (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon") continue;
        const polygons =
            geometry.type === "MultiPolygon" ? geometry.coordinates : [geometry.coordinates];
        for (const polygon of polygons) {
            for (const ring of polygon) {
                for (const position of ring) {
                    bounds.extend([position[0], position[1]]);
                    has = true;
                }
            }
        }
    }
    return has ? bounds : null;
}
