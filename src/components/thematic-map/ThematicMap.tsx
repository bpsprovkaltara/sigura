"use client";

/**
 * Dashboard Peta Tematik (choropleth drill-down) — SIGURA V2.
 *
 * Geometri per (versi, level, parent) dimuat dari GIS service dan di-cache
 * immutable. Nilai indikator = JSON kecil terpisah, di-join di client via
 * setFeatureState → ganti indikator = recolor tanpa refetch geometri.
 *
 * Sumber indikator ada dua: dataset tematik hasil import (numerik), atau
 * atribut master wilkerstat (Area.attrs — numerik & kategorik, sentinel
 * MASTER_DATASET_ID). Tab Tabel berbagi state (versi/dataset/indikator/drill)
 * yang sama dengan peta.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { toast } from "sonner";
import { ChevronRight, Home, Info, Layers, Map as MapIconLucide, Table2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useThematicMapStore, MASTER_DATASET_ID, type Basemap } from "@/modules/thematic/store";
import {
    DRILL_LEVELS,
    useAreasGeoJSON,
    useChoropleth,
    useDatasets,
    useMasterChoropleth,
    useMasterColumns,
    useVersions,
    type AreaFeatureCollection,
    type AreaLevel,
    type CategoricalChoropleth,
} from "@/lib/gis-client";
import { ThematicDataTable } from "./ThematicDataTable";
import { ThematicImportPanel } from "./ThematicImportPanel";

/** Skala 5 kelas statis (colorbrewer YlOrRd) untuk indikator numerik */
const COLORS = ["#ffffb2", "#fecc5c", "#fd8d3c", "#f03b20", "#bd0026"];
/** Palet kategorik diskrit (Tableau 10), cycle bila kategori > 10 */
const CATEGORY_COLORS = [
    "#4E79A7", "#F28E2B", "#E15759", "#76B7B2", "#59A14F",
    "#EDC948", "#B07AA1", "#FF9DA7", "#9C755F", "#BAB0AC",
];
const NO_DATA_COLOR = "#e2e8f0";

const SOURCE_ID = "thematic-areas";
const FILL_LAYER = "thematic-fill";
const LINE_LAYER = "thematic-line";

/** fill-opacity choropleth: solid saat basemap "polos" (fokus data), tembus saat basemap raster
 *  aktif — kalau tetap solid, basemap di baliknya tak akan pernah kelihatan. */
const FILL_OPACITY_SOLID = 0.75;
const FILL_OPACITY_TRANSPARENT = 0.45;

/** Basemap raster gratis tanpa API key — semua layer dibuat sekali di init, ditoggle visibility. */
const BASEMAP_LAYERS: Record<Exclude<Basemap, "polos">, { source: string; tiles: string[]; attribution: string; maxzoom: number }> = {
    osm: {
        source: "osm",
        tiles: [
            "https://a.tile.openstreetmap.org/{z}/{x}/{y}.png",
            "https://b.tile.openstreetmap.org/{z}/{x}/{y}.png",
            "https://c.tile.openstreetmap.org/{z}/{x}/{y}.png",
        ],
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxzoom: 19,
    },
    carto: {
        source: "carto",
        tiles: [
            "https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
            "https://b.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
            "https://c.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
            "https://d.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
        ],
        attribution: '&copy; <a href="https://carto.com/attributions">CARTO</a> &copy; OpenStreetMap contributors',
        maxzoom: 20,
    },
    esri: {
        source: "esri",
        tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
        attribution: "Esri, Maxar, Earthstar Geographics",
        maxzoom: 19,
    },
};
const BASEMAP_LAYER_IDS = Object.keys(BASEMAP_LAYERS) as Exclude<Basemap, "polos">[];

const LEVEL_LABEL: Record<AreaLevel, string> = {
    PROVINSI: "Provinsi",
    KABUPATEN: "Kabupaten/Kota",
    KECAMATAN: "Kecamatan",
    DESA: "Desa/Kelurahan",
    SLS: "SLS",
    SUB_SLS: "Sub-SLS",
};

const nf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

function buildNumericFillColor(breaks: number[]): maplibregl.ExpressionSpecification {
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

function buildCategoricalFillColor(categories: string[]): maplibregl.ExpressionSpecification {
    // "match" butuh minimal satu pasang label/output selain fallback — kategori kosong
    // (mis. attrs versi ini belum terisi) berarti semua wilayah tak berdata.
    if (categories.length === 0) {
        return NO_DATA_COLOR as unknown as maplibregl.ExpressionSpecification;
    }
    const stops: (string)[] = [];
    categories.forEach((cat, i) => stops.push(cat, CATEGORY_COLORS[i % CATEGORY_COLORS.length]));
    const matched: unknown = ["match", ["feature-state", "category"], ...stops, NO_DATA_COLOR];
    return [
        "case",
        ["==", ["feature-state", "category"], null],
        NO_DATA_COLOR,
        matched,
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
    const [nameByCode, setNameByCode] = useState(() => new Map<string, string>());
    const popupRef = useRef<maplibregl.Popup | null>(null);

    const {
        versionCode,
        datasetId,
        columnKey,
        drillPath,
        tab,
        basemap,
        setVersionCode,
        setDatasetId,
        setColumnKey,
        pushDrill,
        jumpToDepth,
        setTab,
        setBasemap,
    } = useThematicMapStore();

    const versions = useVersions();
    const datasets = useDatasets(versionCode);
    const isMaster = datasetId === MASTER_DATASET_ID;
    const dataset = !isMaster ? (datasets.data?.find((d) => d.id === datasetId) ?? null) : null;
    const column = dataset?.columns.find((c) => c.key === columnKey) ?? null;

    // Level saat ini: root = KABUPATEN, tiap drill turun satu level
    const levelIdx = Math.min(1 + drillPath.length, DRILL_LEVELS.length - 1);
    const level = DRILL_LEVELS[levelIdx];
    const parent = drillPath[drillPath.length - 1];
    const datasetLevelIdx = !isMaster && dataset ? DRILL_LEVELS.indexOf(dataset.level) : null;
    const drillLocked = datasetLevelIdx !== null && levelIdx >= datasetLevelIdx;

    const geojson = useAreasGeoJSON(versionCode, level, parent);
    const masterColumnsQuery = useMasterColumns(isMaster ? level : null);
    const masterChoropleth = useMasterChoropleth(
        isMaster ? versionCode : null,
        isMaster ? level : null,
        isMaster ? columnKey : null,
        parent
    );
    const datasetChoropleth = useChoropleth(!isMaster ? datasetId : null, !isMaster ? columnKey : null);

    let activeNumeric: { values: Record<string, number>; breaks: number[] } | null = null;
    let activeCategorical: CategoricalChoropleth | null = null;
    if (isMaster) {
        if (masterChoropleth.data?.kind === "numeric") activeNumeric = masterChoropleth.data;
        else if (masterChoropleth.data?.kind === "categorical") activeCategorical = masterChoropleth.data;
    } else if (datasetChoropleth.data) {
        activeNumeric = datasetChoropleth.data;
    }
    const isChoroplethLoading = isMaster ? masterChoropleth.isLoading : datasetChoropleth.isLoading;

    // Nama wilayah dari geometri yang sedang tampil — dipakai statistik/top-5
    const nameByCodeVisible = useMemo(() => {
        const m = new Map<string, string>();
        for (const f of geojson.data?.features ?? []) m.set(f.properties.code, f.properties.name);
        return m;
    }, [geojson.data]);

    const stats = useMemo(() => {
        if (activeNumeric) {
            const entries = Object.entries(activeNumeric.values);
            if (entries.length === 0) return null;
            const vals = entries.map(([, v]) => v);
            const total = vals.reduce((a, b) => a + b, 0);
            const min = Math.min(...vals);
            const max = Math.max(...vals);
            const avg = total / vals.length;
            const top5 = [...entries]
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5)
                .map(([code, v]) => ({ code, name: nameByCodeVisible.get(code) ?? code, value: v }));
            return { kind: "numeric" as const, min, max, avg, total, top5 };
        }
        if (activeCategorical) {
            const counts = new Map<string, number>();
            for (const cat of Object.values(activeCategorical.values)) {
                counts.set(cat, (counts.get(cat) ?? 0) + 1);
            }
            return { kind: "categorical" as const, counts: [...counts.entries()].sort((a, b) => b[1] - a[1]) };
        }
        return null;
    }, [activeNumeric, activeCategorical, nameByCodeVisible]);

    // Konteks untuk click handler (terpasang sekali di init map)
    const clickCtx = useRef<{ datasetLevelIdx: number | null }>({ datasetLevelIdx: null });

    useEffect(() => {
        clickCtx.current = { datasetLevelIdx };
    }, [datasetLevelIdx]);

    // Default versi = yang ACTIVE bila ada — dropdown sekarang tampilkan semua status
    // (admin/supervisor-only, lihat proxy.ts) supaya DRAFT bisa di-preview & jadi target import.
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

    // Inisialisasi peta tematik MapLibre.
    useEffect(() => {
        if (!mapContainer.current || map.current) return;

        const m = new maplibregl.Map({
            container: mapContainer.current,
            style: {
                version: 8,
                sources: Object.fromEntries(
                    BASEMAP_LAYER_IDS.map((id) => [
                        id,
                        {
                            type: "raster" as const,
                            tiles: BASEMAP_LAYERS[id].tiles,
                            tileSize: 256,
                            attribution: BASEMAP_LAYERS[id].attribution,
                        },
                    ])
                ),
                layers: [
                    { id: "background", type: "background", paint: { "background-color": "#f1f5f9" } },
                    ...BASEMAP_LAYER_IDS.map((id) => ({
                        id,
                        type: "raster" as const,
                        source: id,
                        minzoom: 0,
                        maxzoom: BASEMAP_LAYERS[id].maxzoom,
                        layout: { visibility: "none" as const },
                    })),
                ],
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
                paint: { "fill-color": NO_DATA_COLOR, "fill-opacity": FILL_OPACITY_SOLID },
            });
            m.addLayer({
                id: LINE_LAYER,
                type: "line",
                source: SOURCE_ID,
                paint: { "line-color": "#475569", "line-width": 1 },
            });

            m.on("mouseenter", FILL_LAYER, () => (m.getCanvas().style.cursor = "pointer"));
            m.on("mouseleave", FILL_LAYER, () => {
                m.getCanvas().style.cursor = "";
                popupRef.current?.remove();
            });

            // Tooltip hover: nama wilayah + nilai indikator saat ini (dari feature-state).
            m.on("mousemove", FILL_LAYER, (e) => {
                const f = e.features?.[0];
                if (!f) return;
                const props = f.properties as { code: string; name: string };
                const state = m.getFeatureState({ source: SOURCE_ID, id: props.code }) as {
                    value?: number;
                    category?: string;
                };
                let valueText = "Tidak ada data";
                if (state.category !== undefined) valueText = state.category;
                else if (state.value !== undefined && state.value !== null) {
                    valueText = nf.format(state.value);
                }

                const el = document.createElement("div");
                el.style.fontSize = "12px";
                const strong = document.createElement("strong");
                strong.textContent = props.name;
                el.appendChild(strong);
                el.appendChild(document.createElement("br"));
                el.appendChild(document.createTextNode(valueText));

                if (!popupRef.current) {
                    popupRef.current = new maplibregl.Popup({ closeButton: false, closeOnClick: false });
                }
                popupRef.current.setLngLat(e.lngLat).setDOMContent(el).addTo(m);
            });

            m.on("click", FILL_LAYER, (e) => {
                const f = e.features?.[0];
                if (!f) return;
                const props = f.properties as { code: string; name: string; level: AreaLevel };
                setNameByCode((current) => {
                    const next = new Map(current);
                    next.set(props.code, props.name);
                    return next;
                });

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

    // Basemap switcher: tampilkan hanya layer raster terpilih (background layer selalu di bawahnya).
    // fill-opacity ikut turun saat basemap raster aktif — solid 0.75 menutupi basemap sepenuhnya.
    useEffect(() => {
        if (!mapReady || !map.current) return;
        const m = map.current;
        for (const id of BASEMAP_LAYER_IDS) {
            m.setLayoutProperty(id, "visibility", basemap === id ? "visible" : "none");
        }
        m.setPaintProperty(
            FILL_LAYER,
            "fill-opacity",
            basemap === "polos" ? FILL_OPACITY_SOLID : FILL_OPACITY_TRANSPARENT
        );
    }, [mapReady, basemap]);

    // Pewarnaan choropleth: nilai/kategori → feature-state, breaks/kategori → fill-color expression
    useEffect(() => {
        if (!mapReady || !map.current) return;
        const m = map.current;
        m.removeFeatureState({ source: SOURCE_ID });
        if (activeCategorical) {
            for (const [code, cat] of Object.entries(activeCategorical.values)) {
                m.setFeatureState({ source: SOURCE_ID, id: code }, { category: cat });
            }
            m.setPaintProperty(FILL_LAYER, "fill-color", buildCategoricalFillColor(activeCategorical.categories));
        } else if (activeNumeric) {
            for (const [code, value] of Object.entries(activeNumeric.values)) {
                m.setFeatureState({ source: SOURCE_ID, id: code }, { value });
            }
            m.setPaintProperty(FILL_LAYER, "fill-color", buildNumericFillColor(activeNumeric.breaks));
        } else {
            m.setPaintProperty(FILL_LAYER, "fill-color", NO_DATA_COLOR);
        }
    }, [mapReady, activeNumeric, activeCategorical, geojson.data]);

    const activeColumnLabel = isMaster
        ? (masterColumnsQuery.data?.find((c) => c.key === columnKey)?.label ?? columnKey ?? "")
        : (column?.label ?? "");
    const activeColumnUnit = !isMaster ? column?.unit : undefined;

    return (
        <div className="flex h-full flex-col gap-3">
            {/* Tab switcher — baris sejajar di atas, supaya sidebar & konten mulai di y yang sama */}
            <div className="flex gap-1">
                <Button variant={tab === "map" ? "default" : "outline"} size="sm" onClick={() => setTab("map")}>
                    <MapIconLucide className="mr-2 h-4 w-4" />
                    Peta
                </Button>
                <Button variant={tab === "table" ? "default" : "outline"} size="sm" onClick={() => setTab("table")}>
                    <Table2 className="mr-2 h-4 w-4" />
                    Tabel
                </Button>
                <Button variant={tab === "import" ? "default" : "outline"} size="sm" onClick={() => setTab("import")}>
                    <Upload className="mr-2 h-4 w-4" />
                    Import
                </Button>
            </div>

            <div className="flex min-h-0 flex-1 gap-4">
                {/* Sidebar kontrol */}
                <aside className="flex w-72 shrink-0 flex-col gap-4 overflow-y-auto">
                    <div className="flex flex-col gap-3 rounded-lg border p-3">
                        <div className="flex flex-col gap-1.5">
                            <span className="text-xs font-medium text-muted-foreground">Versi wilkerstat</span>
                            <Select value={versionCode ?? ""} onValueChange={setVersionCode}>
                                <SelectTrigger>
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
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <span className="text-xs font-medium text-muted-foreground">Dataset tematik</span>
                            <Select value={datasetId ?? ""} onValueChange={setDatasetId} disabled={!versionCode}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Pilih dataset" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={MASTER_DATASET_ID}>Master Wilkerstat</SelectItem>
                                    {datasets.data?.map((d) => (
                                        <SelectItem key={d.id} value={d.id}>
                                            {d.name} ({LEVEL_LABEL[d.level]})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <span className="text-xs font-medium text-muted-foreground">Indikator</span>
                            <Select
                                value={columnKey ?? ""}
                                onValueChange={setColumnKey}
                                disabled={isMaster ? !masterColumnsQuery.data?.length : !dataset}
                            >
                                <SelectTrigger>
                                    <SelectValue
                                        placeholder={
                                            isMaster && masterColumnsQuery.data?.length === 0
                                                ? "Tidak ada atribut di level ini"
                                                : "Pilih indikator"
                                        }
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    {isMaster
                                        ? masterColumnsQuery.data?.map((c) => (
                                              <SelectItem key={c.key} value={c.key}>
                                                  {c.label}
                                              </SelectItem>
                                          ))
                                        : dataset?.columns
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

                        <div className="flex flex-col gap-1.5">
                            <span className="text-xs font-medium text-muted-foreground">Basemap</span>
                            <Select value={basemap} onValueChange={(v) => setBasemap(v as Basemap)}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="polos">Polos</SelectItem>
                                    <SelectItem value="osm">OpenStreetMap</SelectItem>
                                    <SelectItem value="carto">Terang</SelectItem>
                                    <SelectItem value="esri">Satelit</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Breadcrumb drill-down */}
                    <div className="flex flex-wrap items-center gap-1 rounded-lg border p-3 text-sm text-muted-foreground">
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
                                    {nameByCode.get(code) ?? code}
                                </button>
                            </span>
                        ))}
                        <span className="ml-2 rounded bg-muted px-2 py-0.5 text-xs">Level: {LEVEL_LABEL[level]}</span>
                    </div>

                    {/* Notice batas drill */}
                    {drillLocked && dataset && (
                        <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
                            <Info className="h-4 w-4 shrink-0" />
                            Drill-down berhenti di level {LEVEL_LABEL[dataset.level]} — level terdalam dataset
                            &quot;{dataset.name}&quot;.
                        </div>
                    )}

                    {/* Statistik */}
                    {stats && (
                        <div className="flex flex-col gap-2 rounded-lg border p-3">
                            <span className="text-xs font-medium text-muted-foreground">
                                Statistik {activeColumnLabel}
                                {activeColumnUnit ? ` (${activeColumnUnit})` : ""}
                            </span>
                            {stats.kind === "numeric" ? (
                                <>
                                    <div className="grid grid-cols-2 gap-2 text-xs">
                                        <div className="rounded bg-muted px-2 py-1.5">
                                            <div className="text-muted-foreground">Min</div>
                                            <div className="font-medium">{nf.format(stats.min)}</div>
                                        </div>
                                        <div className="rounded bg-muted px-2 py-1.5">
                                            <div className="text-muted-foreground">Maks</div>
                                            <div className="font-medium">{nf.format(stats.max)}</div>
                                        </div>
                                        <div className="rounded bg-muted px-2 py-1.5">
                                            <div className="text-muted-foreground">Rata-rata</div>
                                            <div className="font-medium">{nf.format(stats.avg)}</div>
                                        </div>
                                        <div className="rounded bg-muted px-2 py-1.5">
                                            <div className="text-muted-foreground">Total</div>
                                            <div className="font-medium">{nf.format(stats.total)}</div>
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-1 text-xs">
                                        <span className="text-muted-foreground">Top 5</span>
                                        {stats.top5.map((t, i) => (
                                            <div key={t.code} className="flex items-center justify-between gap-2">
                                                <span className="truncate">{i + 1}. {t.name}</span>
                                                <span className="font-medium">{nf.format(t.value)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            ) : (
                                <div className="flex flex-col gap-1 text-xs">
                                    {stats.counts.map(([cat, count], i) => (
                                        <div key={cat} className="flex items-center gap-2">
                                            <span
                                                className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                                                style={{ backgroundColor: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }}
                                            />
                                            <span className="flex-1 truncate">{cat}</span>
                                            <span className="font-medium">{count}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </aside>

                {/* Konten utama: tab Peta / Tabel */}
                <div className="min-w-0 flex-1">
                    <div className="relative h-full min-h-[420px] overflow-hidden rounded-lg border">
                        {/* Map tetap ter-mount di DOM (bukan unmount saat tab tabel) — hindari re-init MapLibre */}
                        <div className={tab === "map" ? "h-full w-full" : "hidden"}>
                            <div ref={mapContainer} className="h-full w-full" />
                            {!geojson.data && geojson.isLoading ? (
                                <Skeleton className="absolute inset-0 h-full w-full rounded-none" />
                            ) : (
                                (geojson.isLoading || isChoroplethLoading) && (
                                    <div className="absolute left-2 top-2 rounded bg-background/90 px-3 py-1 text-sm shadow">
                                        Memuat…
                                    </div>
                                )
                            )}
                            {geojson.isError && (
                                <div className="absolute left-2 top-2 rounded bg-destructive px-3 py-1 text-sm text-white shadow">
                                    Gagal memuat boundary — cek GIS service ({(geojson.error as Error).message})
                                </div>
                            )}
                            {activeNumeric && (
                                <div className="absolute bottom-3 left-3 rounded-md bg-background/95 p-3 text-xs shadow-md">
                                    <div className="mb-1.5 font-medium">
                                        {activeColumnLabel}
                                        {activeColumnUnit ? ` (${activeColumnUnit})` : ""}
                                    </div>
                                    {COLORS.map((color, i) => (
                                        <div key={color} className="flex items-center gap-2 py-0.5">
                                            <span
                                                className="inline-block h-3 w-5 rounded-sm border border-black/10"
                                                style={{ backgroundColor: color }}
                                            />
                                            <span>
                                                {nf.format(activeNumeric.breaks[i])} – {nf.format(activeNumeric.breaks[i + 1])}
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
                            {activeCategorical && (
                                <div className="absolute bottom-3 left-3 rounded-md bg-background/95 p-3 text-xs shadow-md">
                                    <div className="mb-1.5 flex items-center gap-1.5 font-medium">
                                        <Layers className="h-3.5 w-3.5" />
                                        {activeColumnLabel}
                                    </div>
                                    {activeCategorical.categories.map((cat, i) => (
                                        <div key={cat} className="flex items-center gap-2 py-0.5">
                                            <span
                                                className="inline-block h-3 w-5 rounded-sm border border-black/10"
                                                style={{ backgroundColor: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }}
                                            />
                                            <span>{cat}</span>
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
                        {tab === "table" && (
                            <div className="h-full w-full overflow-hidden p-3">
                                <ThematicDataTable />
                            </div>
                        )}
                        {tab === "import" && (
                            <div className="h-full w-full overflow-y-auto p-4">
                                <ThematicImportPanel />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
