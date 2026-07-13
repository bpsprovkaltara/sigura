"use client";

/**
 * Peta Tematik (choropleth drill-down) — SIGURA V2.
 *
 * Geometri per (versi, level, parent) dimuat dari GIS service dan di-cache
 * immutable. Nilai indikator = JSON kecil terpisah, di-join di client via
 * setFeatureState → ganti indikator = recolor tanpa refetch geometri.
 */

import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { toast } from "sonner";
import { ChevronRight, Home, Info } from "lucide-react";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useThematicMapStore } from "@/store/useThematicMapStore";
import {
    DRILL_LEVELS,
    useAreasGeoJSON,
    useChoropleth,
    useDatasets,
    useVersions,
    type AreaFeatureCollection,
    type AreaLevel,
} from "@/lib/gis-client";

/** Skala 5 kelas statis (colorbrewer YlOrRd) */
const COLORS = ["#ffffb2", "#fecc5c", "#fd8d3c", "#f03b20", "#bd0026"];
const NO_DATA_COLOR = "#e2e8f0";

const SOURCE_ID = "thematic-areas";
const FILL_LAYER = "thematic-fill";
const LINE_LAYER = "thematic-line";

const LEVEL_LABEL: Record<AreaLevel, string> = {
    PROVINSI: "Provinsi",
    KABUPATEN: "Kabupaten/Kota",
    KECAMATAN: "Kecamatan",
    DESA: "Desa/Kelurahan",
    SLS: "SLS",
    SUB_SLS: "Sub-SLS",
};

const nf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

function buildFillColor(breaks: number[]): maplibregl.ExpressionSpecification {
    // Step expression butuh threshold strictly ascending — dedupe quantile kembar
    const stops: (number | string)[] = [COLORS[0]];
    let last = breaks[0];
    for (let i = 1; i <= 4; i++) {
        if (breaks[i] > last) {
            stops.push(breaks[i], COLORS[i]);
            last = breaks[i];
        }
    }
    const colored: unknown =
        stops.length > 1 ? ["step", ["feature-state", "value"], ...stops] : COLORS[2];
    return [
        "case",
        ["==", ["feature-state", "value"], null],
        NO_DATA_COLOR,
        colored,
    ] as maplibregl.ExpressionSpecification;
}

function boundsOf(fc: AreaFeatureCollection): maplibregl.LngLatBounds | null {
    const bounds = new maplibregl.LngLatBounds();
    let has = false;
    for (const f of fc.features) {
        const polys =
            f.geometry.type === "MultiPolygon"
                ? f.geometry.coordinates
                : [(f.geometry as unknown as GeoJSON.Polygon).coordinates];
        for (const poly of polys) {
            for (const [lng, lat] of poly[0]) {
                bounds.extend([lng, lat]);
                has = true;
            }
        }
    }
    return has ? bounds : null;
}

export function ThematicMap() {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<maplibregl.Map | null>(null);
    const [mapReady, setMapReady] = useState(false);
    /** Nama area yang pernah diklik — untuk label breadcrumb */
    const nameByCode = useRef(new Map<string, string>());

    const {
        versionCode,
        datasetId,
        columnKey,
        drillPath,
        setVersionCode,
        setDatasetId,
        setColumnKey,
        pushDrill,
        jumpToDepth,
    } = useThematicMapStore();

    const versions = useVersions();
    const datasets = useDatasets(versionCode);
    const dataset = datasets.data?.find((d) => d.id === datasetId) ?? null;
    const column = dataset?.columns.find((c) => c.key === columnKey) ?? null;

    // Level saat ini: root = KABUPATEN, tiap drill turun satu level
    const levelIdx = Math.min(1 + drillPath.length, DRILL_LEVELS.length - 1);
    const level = DRILL_LEVELS[levelIdx];
    const parent = drillPath[drillPath.length - 1];
    const datasetLevelIdx = dataset ? DRILL_LEVELS.indexOf(dataset.level) : null;
    const drillLocked = datasetLevelIdx !== null && levelIdx >= datasetLevelIdx;

    const geojson = useAreasGeoJSON(versionCode, level, parent);
    const choropleth = useChoropleth(datasetId, columnKey);

    // Konteks untuk click handler (terpasang sekali di init map)
    const clickCtx = useRef<{ datasetLevelIdx: number | null }>({ datasetLevelIdx: null });
    clickCtx.current = { datasetLevelIdx };

    // Default versi = yang ACTIVE
    useEffect(() => {
        if (!versionCode && versions.data?.length) {
            const active = versions.data.find((v) => v.status === "ACTIVE") ?? versions.data[0];
            setVersionCode(active.code);
        }
    }, [versions.data, versionCode, setVersionCode]);

    // Dataset level lebih dangkal dari posisi drill → naikkan drill ke level dataset
    useEffect(() => {
        if (datasetLevelIdx !== null && levelIdx > datasetLevelIdx) {
            jumpToDepth(Math.max(0, datasetLevelIdx - 1));
        }
    }, [datasetLevelIdx, levelIdx, jumpToDepth]);

    // Init peta (pola sama dengan src/components/map/Map.tsx)
    useEffect(() => {
        if (!mapContainer.current || map.current) return;

        const m = new maplibregl.Map({
            container: mapContainer.current,
            style: {
                version: 8,
                sources: {
                    osm: {
                        type: "raster",
                        tiles: [
                            "https://a.tile.openstreetmap.org/{z}/{x}/{y}.png",
                            "https://b.tile.openstreetmap.org/{z}/{x}/{y}.png",
                            "https://c.tile.openstreetmap.org/{z}/{x}/{y}.png",
                        ],
                        tileSize: 256,
                        attribution:
                            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
                    },
                },
                layers: [{ id: "osm", type: "raster", source: "osm", minzoom: 0, maxzoom: 19 }],
            },
            center: [117.4, 3.6],
            zoom: 6.5,
            attributionControl: false,
        });
        map.current = m;
        m.addControl(new maplibregl.NavigationControl(), "top-right");

        m.on("load", () => {
            m.addSource(SOURCE_ID, {
                type: "geojson",
                data: { type: "FeatureCollection", features: [] },
                promoteId: "code", // feature id = kode area → setFeatureState by code
            });
            m.addLayer({
                id: FILL_LAYER,
                type: "fill",
                source: SOURCE_ID,
                paint: { "fill-color": NO_DATA_COLOR, "fill-opacity": 0.75 },
            });
            m.addLayer({
                id: LINE_LAYER,
                type: "line",
                source: SOURCE_ID,
                paint: { "line-color": "#475569", "line-width": 1 },
            });

            m.on("mouseenter", FILL_LAYER, () => (m.getCanvas().style.cursor = "pointer"));
            m.on("mouseleave", FILL_LAYER, () => (m.getCanvas().style.cursor = ""));

            m.on("click", FILL_LAYER, (e) => {
                const f = e.features?.[0];
                if (!f) return;
                const props = f.properties as { code: string; name: string; level: AreaLevel };
                nameByCode.current.set(props.code, props.name);

                const nextIdx = DRILL_LEVELS.indexOf(props.level) + 1;
                if (nextIdx >= DRILL_LEVELS.length) {
                    toast.info("Sudah di level terdalam (SLS)");
                    return;
                }
                const { datasetLevelIdx: maxIdx } = clickCtx.current;
                if (maxIdx !== null && nextIdx > maxIdx) {
                    toast.info(
                        `Drill-down dibatasi sampai level ${LEVEL_LABEL[DRILL_LEVELS[maxIdx]]} — level terdalam dataset ini`
                    );
                    return;
                }
                pushDrill(props.code);
            });

            setMapReady(true);
        });

        return () => {
            m.remove();
            map.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Swap data boundary saat (versi, level, parent) berubah
    useEffect(() => {
        if (!mapReady || !geojson.data || !map.current) return;
        const src = map.current.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
        if (!src) return;
        src.setData(geojson.data as GeoJSON.FeatureCollection);
        const bounds = boundsOf(geojson.data);
        if (bounds) map.current.fitBounds(bounds, { padding: 48, duration: 600 });
    }, [mapReady, geojson.data]);

    // Pewarnaan choropleth: nilai → feature-state, breaks → fill-color expression
    useEffect(() => {
        if (!mapReady || !map.current) return;
        const m = map.current;
        m.removeFeatureState({ source: SOURCE_ID });
        if (!choropleth.data) {
            m.setPaintProperty(FILL_LAYER, "fill-color", NO_DATA_COLOR);
            return;
        }
        for (const [code, value] of Object.entries(choropleth.data.values)) {
            m.setFeatureState({ source: SOURCE_ID, id: code }, { value });
        }
        m.setPaintProperty(FILL_LAYER, "fill-color", buildFillColor(choropleth.data.breaks));
    }, [mapReady, choropleth.data, geojson.data]);

    const breaks = choropleth.data?.breaks;

    return (
        <div className="flex h-full flex-col gap-3">
            {/* Kontrol: versi / dataset / indikator */}
            <div className="flex flex-wrap items-center gap-2">
                <Select value={versionCode ?? ""} onValueChange={setVersionCode}>
                    <SelectTrigger className="w-[160px]">
                        <SelectValue placeholder="Versi wilkerstat" />
                    </SelectTrigger>
                    <SelectContent>
                        {versions.data?.map((v) => (
                            <SelectItem key={v.id} value={v.code}>
                                {v.code} {v.status === "ACTIVE" ? "● aktif" : `(${v.status.toLowerCase()})`}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                <Select
                    value={datasetId ?? ""}
                    onValueChange={setDatasetId}
                    disabled={!datasets.data?.length}
                >
                    <SelectTrigger className="w-[220px]">
                        <SelectValue
                            placeholder={
                                datasets.data?.length === 0 ? "Belum ada dataset" : "Pilih dataset tematik"
                            }
                        />
                    </SelectTrigger>
                    <SelectContent>
                        {datasets.data?.map((d) => (
                            <SelectItem key={d.id} value={d.id}>
                                {d.name} ({LEVEL_LABEL[d.level]})
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                <Select value={columnKey ?? ""} onValueChange={setColumnKey} disabled={!dataset}>
                    <SelectTrigger className="w-[200px]">
                        <SelectValue placeholder="Pilih indikator" />
                    </SelectTrigger>
                    <SelectContent>
                        {dataset?.columns
                            .filter((c) => c.type === "number")
                            .map((c) => (
                                <SelectItem key={c.key} value={c.key}>
                                    {c.label}
                                    {c.unit ? ` (${c.unit})` : ""}
                                </SelectItem>
                            ))}
                    </SelectContent>
                </Select>
            </div>

            {/* Breadcrumb drill-down */}
            <div className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
                <button
                    type="button"
                    onClick={() => jumpToDepth(0)}
                    className="flex items-center gap-1 rounded px-1 hover:text-foreground"
                >
                    <Home className="h-3.5 w-3.5" />
                    {LEVEL_LABEL.KABUPATEN}
                </button>
                {drillPath.map((code, i) => (
                    <span key={code} className="flex items-center gap-1">
                        <ChevronRight className="h-3.5 w-3.5" />
                        <button
                            type="button"
                            onClick={() => jumpToDepth(i + 1)}
                            className="rounded px-1 hover:text-foreground"
                        >
                            {nameByCode.current.get(code) ?? code}
                        </button>
                    </span>
                ))}
                <span className="ml-2 rounded bg-muted px-2 py-0.5 text-xs">
                    Level: {LEVEL_LABEL[level]}
                </span>
            </div>

            {/* Notice batas drill */}
            {drillLocked && dataset && (
                <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
                    <Info className="h-4 w-4 shrink-0" />
                    Drill-down berhenti di level {LEVEL_LABEL[dataset.level]} — level terdalam dataset
                    &quot;{dataset.name}&quot;.
                </div>
            )}

            {/* Peta + legend */}
            <div className="relative min-h-[420px] flex-1 overflow-hidden rounded-lg border">
                <div ref={mapContainer} className="absolute inset-0" />
                {(geojson.isLoading || choropleth.isLoading) && (
                    <div className="absolute left-2 top-2 rounded bg-background/90 px-3 py-1 text-sm shadow">
                        Memuat…
                    </div>
                )}
                {geojson.isError && (
                    <div className="absolute left-2 top-2 rounded bg-destructive px-3 py-1 text-sm text-white shadow">
                        Gagal memuat boundary — cek GIS service ({(geojson.error as Error).message})
                    </div>
                )}
                {breaks && column && (
                    <div className="absolute bottom-3 left-3 rounded-md bg-background/95 p-3 text-xs shadow-md">
                        <div className="mb-1.5 font-medium">
                            {column.label}
                            {column.unit ? ` (${column.unit})` : ""}
                        </div>
                        {COLORS.map((color, i) => (
                            <div key={color} className="flex items-center gap-2 py-0.5">
                                <span
                                    className="inline-block h-3 w-5 rounded-sm border border-black/10"
                                    style={{ backgroundColor: color }}
                                />
                                <span>
                                    {nf.format(breaks[i])} – {nf.format(breaks[i + 1])}
                                </span>
                            </div>
                        ))}
                        <div className="flex items-center gap-2 py-0.5">
                            <span
                                className="inline-block h-3 w-5 rounded-sm border border-black/10"
                                style={{ backgroundColor: NO_DATA_COLOR }}
                            />
                            <span>Tidak ada data</span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
