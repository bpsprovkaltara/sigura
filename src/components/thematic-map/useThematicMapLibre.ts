"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import { toast } from "sonner";
import { useBaseMap } from "@/hooks/useBaseMap";
import { MAP_LABEL_LAYER } from "@/components/patterns/map-style";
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
 * Siklus hidup peta MapLibre: swap boundary per (versi, level, parent),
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
    const { container, map, loaded, palette } = useBaseMap({ center: [117.4, 3.6], zoom: 6.5 });

    // Konteks untuk click handler (terpasang sekali di init map)
    const clickCtx = useRef({ datasetLevelIdx, onDrill, onAreaClick });

    useEffect(() => {
        clickCtx.current = { datasetLevelIdx, onDrill, onAreaClick };
    }, [datasetLevelIdx, onDrill, onAreaClick]);

    // Lapisan data dan raster; dipasang ulang tiap gaya dimuat karena ganti tema membuangnya.
    useEffect(() => {
        if (!loaded || loaded.map.getSource(SOURCE_ID)) return;
        const m = loaded.map;
        for (const id of BASEMAP_LAYER_IDS) {
            const { tiles, attribution, maxzoom } = BASEMAP_LAYERS[id];
            m.addSource(id, { type: "raster", tiles, tileSize: 256, attribution });
            m.addLayer({ id, type: "raster", source: id, maxzoom, layout: { visibility: "none" } }, MAP_LABEL_LAYER);
        }
        m.addSource(SOURCE_ID, {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
            promoteId: "code", // feature id = kode area → setFeatureState by code
        });
        m.addLayer(
            { id: FILL_LAYER, type: "fill", source: SOURCE_ID, paint: { "fill-color": NO_DATA_COLOR } },
            MAP_LABEL_LAYER
        );
        m.addLayer(
            { id: LINE_LAYER, type: "line", source: SOURCE_ID, paint: { "line-color": palette.outline, "line-width": 1 } },
            MAP_LABEL_LAYER
        );
    }, [loaded, palette]);

    // Interaksi; listener per-lapisan bertahan saat gaya diganti.
    useEffect(() => {
        const m = map;
        if (!m) return;
        const popup = new maplibregl.Popup({
            closeButton: false,
            closeOnClick: false,
            // Tooltip tidak boleh menangkap mouse: klik drill-down akan terhalang.
            offset: 12,
            className: "[&>*]:pointer-events-none!",
        });
        const subscriptions = [
            m.on("mouseenter", FILL_LAYER, () => {
                m.getCanvas().style.cursor = "pointer";
            }),
            m.on("mouseleave", FILL_LAYER, () => {
                m.getCanvas().style.cursor = "";
                popup.remove();
            }),
            // Tooltip hover: nama wilayah + nilai indikator saat ini (dari feature-state).
            m.on("mousemove", FILL_LAYER, (e) => {
                const f = e.features?.[0];
                if (!f) return;
                const props = f.properties as { code: string; name: string };
                const state = m.getFeatureState({ source: SOURCE_ID, id: props.code }) as {
                    value?: number | null;
                    category?: string;
                };
                let valueText = "Tidak ada data";
                if (state.category !== undefined) valueText = state.category;
                else if (state.value !== undefined && state.value !== null) valueText = nf.format(state.value);

                const el = document.createElement("div");
                const strong = document.createElement("strong");
                strong.textContent = props.name;
                el.append(strong, document.createElement("br"), valueText);
                popup.setLngLat(e.lngLat).setDOMContent(el).addTo(m);
            }),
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
            }),
        ];
        return () => {
            popup.remove();
            subscriptions.forEach((subscription) => subscription.unsubscribe());
        };
    }, [map]);

    // Swap data boundary saat (versi, level, parent) berubah
    useEffect(() => {
        if (!loaded || !geojson) return;
        loaded.map.getSource<maplibregl.GeoJSONSource>(SOURCE_ID)?.setData(geojson as GeoJSON.FeatureCollection);
    }, [loaded, geojson]);

    useEffect(() => {
        const bounds = geojson && boundsOf(geojson);
        if (map && bounds) map.fitBounds(bounds, { padding: 48, duration: 480 });
    }, [map, geojson]);

    // Satelit tetap memakai nama tempat; raster OSM sudah punya label sendiri.
    // fill-opacity turun saat raster aktif — solid 0.75 menutupi basemap sepenuhnya.
    useEffect(() => {
        if (!loaded) return;
        const m = loaded.map;
        const show = (id: string, visible: boolean) =>
            m.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
        for (const { id } of m.getStyle().layers) {
            if (id === MAP_LABEL_LAYER) show(id, basemap === "peta" || basemap === "esri");
            else if (id.startsWith("ds-") && id !== "ds-land") show(id, basemap === "peta");
        }
        for (const id of BASEMAP_LAYER_IDS) show(id, basemap === id);
        const raster = basemap === "osm" || basemap === "esri";
        m.setPaintProperty(FILL_LAYER, "fill-opacity", raster ? FILL_OPACITY_TRANSPARENT : FILL_OPACITY_SOLID);
    }, [loaded, basemap]);

    // Pewarnaan choropleth: nilai/kategori → feature-state, breaks/kategori → fill-color expression
    useEffect(() => {
        if (!loaded) return;
        const m = loaded.map;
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
    }, [loaded, activeNumeric, activeCategorical, geojson]);

    return container;
}
