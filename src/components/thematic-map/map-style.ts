import maplibregl from "maplibre-gl";
import type { Basemap } from "@/modules/thematic/store";
import type { AreaFeatureCollection, AreaLevel } from "@/lib/gis-client";

/** Skala 5 kelas statis (colorbrewer YlOrRd) untuk indikator numerik */
export const COLORS = ["#ffffb2", "#fecc5c", "#fd8d3c", "#f03b20", "#bd0026"];
/** Palet kategorik diskrit (Tableau 10), cycle bila kategori > 10 */
export const CATEGORY_COLORS = [
    "#4E79A7", "#F28E2B", "#E15759", "#76B7B2", "#59A14F",
    "#EDC948", "#B07AA1", "#FF9DA7", "#9C755F", "#BAB0AC",
];
export const NO_DATA_COLOR = "#e2e8f0";

export const SOURCE_ID = "thematic-areas";
export const FILL_LAYER = "thematic-fill";
export const LINE_LAYER = "thematic-line";

/** fill-opacity choropleth: solid saat basemap "polos" (fokus data), tembus saat basemap raster
 *  aktif — kalau tetap solid, basemap di baliknya tak akan pernah kelihatan. */
export const FILL_OPACITY_SOLID = 0.75;
export const FILL_OPACITY_TRANSPARENT = 0.45;

/** Basemap raster gratis tanpa API key — semua layer dibuat sekali di init, ditoggle visibility. */
export const BASEMAP_LAYERS: Record<Exclude<Basemap, "polos">, { source: string; tiles: string[]; attribution: string; maxzoom: number }> = {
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
export const BASEMAP_LAYER_IDS = Object.keys(BASEMAP_LAYERS) as Exclude<Basemap, "polos">[];

export const LEVEL_LABEL: Record<AreaLevel, string> = {
    PROVINSI: "Provinsi",
    KABUPATEN: "Kabupaten/Kota",
    KECAMATAN: "Kecamatan",
    DESA: "Desa/Kelurahan",
    SLS: "SLS",
    SUB_SLS: "Sub-SLS",
};

export const nf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

export function buildNumericFillColor(breaks: number[]): maplibregl.ExpressionSpecification {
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

/** Warna kategori menurut indeksnya di `categories`, sama dengan `fill-color` peta; di luar daftar = tanpa data. */
export function categoryColor(categories: string[], category: string): string {
    const index = categories.indexOf(category);
    return index < 0 ? NO_DATA_COLOR : CATEGORY_COLORS[index % CATEGORY_COLORS.length];
}

export function buildCategoricalFillColor(categories: string[]): maplibregl.ExpressionSpecification {
    // "match" butuh minimal satu pasang label/output selain fallback — kategori kosong
    // (mis. attrs versi ini belum terisi) berarti semua wilayah tak berdata.
    if (categories.length === 0) {
        return NO_DATA_COLOR as unknown as maplibregl.ExpressionSpecification;
    }
    const stops: (string)[] = [];
    categories.forEach((cat) => stops.push(cat, categoryColor(categories, cat)));
    const matched: unknown = ["match", ["feature-state", "category"], ...stops, NO_DATA_COLOR];
    return [
        "case",
        ["==", ["feature-state", "category"], null],
        NO_DATA_COLOR,
        matched,
    ] as maplibregl.ExpressionSpecification;
}

export function boundsOf(fc: AreaFeatureCollection): maplibregl.LngLatBounds | null {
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
