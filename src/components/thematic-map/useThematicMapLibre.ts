"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { toast } from "sonner";
import type { Basemap } from "@/modules/thematic/store";
import {
    DRILL_LEVELS,
    type AreaFeatureCollection,
    type AreaLevel,
    type CategoricalChoropleth,
    type NumericChoropleth,
} from "@/lib/gis-client";
import {
    BASEMAP_LAYERS,
    BASEMAP_LAYER_IDS,
    FILL_LAYER,
    FILL_OPACITY_SOLID,
    FILL_OPACITY_TRANSPARENT,
    LEVEL_LABEL,
    LINE_LAYER,
    NO_DATA_COLOR,
    SOURCE_ID,
    boundsOf,
    buildCategoricalFillColor,
    buildNumericFillColor,
    nf,
} from "./map-style";

/** Nilai + breaks numerik; dataset tematik dan master berbagi bentuk ini. */
export type NumericValues = Pick<NumericChoropleth, "values" | "breaks">;

interface ThematicMapLibreOptions {
    geojson: AreaFeatureCollection | undefined;
    basemap: Basemap;
    activeNumeric: NumericValues | null;
    activeCategorical: CategoricalChoropleth | null;
    /** Level terdalam dataset aktif; null = tanpa batas (master). */
    datasetLevelIdx: number | null;
    onDrill: (code: string) => void;
    /** Nama area yang diklik — untuk label breadcrumb. */
    onAreaClick: (code: string, name: string) => void;
}

/**
 * Siklus hidup peta MapLibre: init sekali, swap boundary per (versi, level, parent),
 * basemap, pewarnaan choropleth lewat feature-state, tooltip hover, dan klik drill-down.
 */
export function useThematicMapLibre({
    geojson,
    basemap,
    activeNumeric,
    activeCategorical,
    datasetLevelIdx,
    onDrill,
    onAreaClick,
}: ThematicMapLibreOptions) {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<maplibregl.Map | null>(null);
    const [mapReady, setMapReady] = useState(false);
    const popupRef = useRef<maplibregl.Popup | null>(null);

    // Konteks untuk click handler (terpasang sekali di init map)
    const clickCtx = useRef({ datasetLevelIdx, onDrill, onAreaClick });

    useEffect(() => {
        clickCtx.current = { datasetLevelIdx, onDrill, onAreaClick };
    }, [datasetLevelIdx, onDrill, onAreaClick]);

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
                const { datasetLevelIdx: maxIdx, onDrill: drill, onAreaClick: remember } = clickCtx.current;
                remember(props.code, props.name);

                const nextIdx = DRILL_LEVELS.indexOf(props.level) + 1;
                if (nextIdx >= DRILL_LEVELS.length) {
                    toast.info("Sudah di level terdalam (SLS)");
                    return;
                }
                if (maxIdx !== null && nextIdx > maxIdx) {
                    toast.info(
                        `Drill-down dibatasi sampai level ${LEVEL_LABEL[DRILL_LEVELS[maxIdx]]} — level terdalam dataset ini`
                    );
                    return;
                }
                drill(props.code);
            });

            setMapReady(true);
        });

        return () => {
            m.remove();
            map.current = null;
        };
    }, []);

    // Swap data boundary saat (versi, level, parent) berubah
    useEffect(() => {
        if (!mapReady || !geojson || !map.current) return;
        const src = map.current.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
        if (!src) return;
        src.setData(geojson as GeoJSON.FeatureCollection);
        const bounds = boundsOf(geojson);
        if (bounds) // 480ms = token motion "slower"; tanpa `essential`, MapLibre melewati animasi saat prefers-reduced-motion.
        map.current.fitBounds(bounds, { padding: 48, duration: 480 });
    }, [mapReady, geojson]);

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
    }, [mapReady, activeNumeric, activeCategorical, geojson]);

    return mapContainer;
}
