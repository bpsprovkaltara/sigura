import { create } from "zustand";

/** Sentinel datasetId untuk peta tematik dasar dari Area.attrs master (bukan ThematicDataset). */
export const MASTER_DATASET_ID = "__master";

export type ThematicTab = "map" | "table" | "import";
export type Basemap = "polos" | "osm" | "carto" | "esri";

interface ThematicMapStore {
    /** Kode versi wilkerstat terpilih, mis. "2024.1" */
    versionCode: string | null;
    /** Dataset tematik terpilih, atau MASTER_DATASET_ID untuk atribut master */
    datasetId: string | null;
    /** Kolom indikator terpilih dari dataset.columns / kolom master */
    columnKey: string | null;
    /** Jejak drill-down: kode area yang diklik, urut dari atas */
    drillPath: string[];
    tab: ThematicTab;
    basemap: Basemap;

    setVersionCode: (code: string | null) => void;
    setDatasetId: (id: string | null) => void;
    setColumnKey: (key: string | null) => void;
    pushDrill: (code: string) => void;
    /** Lompat balik ke kedalaman tertentu (0 = root) via breadcrumb */
    jumpToDepth: (depth: number) => void;
    resetDrill: () => void;
    setTab: (tab: ThematicTab) => void;
    setBasemap: (basemap: Basemap) => void;
}

export const useThematicMapStore = create<ThematicMapStore>((set) => ({
    versionCode: null,
    datasetId: null,
    columnKey: null,
    drillPath: [],
    tab: "map",
    basemap: "polos",

    // Ganti versi = ganti semesta wilayah → reset dataset & drill
    setVersionCode: (code) =>
        set({ versionCode: code, datasetId: null, columnKey: null, drillPath: [] }),
    setDatasetId: (id) => set({ datasetId: id, columnKey: null }),
    setColumnKey: (key) => set({ columnKey: key }),
    pushDrill: (code) => set((state) => ({ drillPath: [...state.drillPath, code] })),
    jumpToDepth: (depth) => set((state) => ({ drillPath: state.drillPath.slice(0, depth) })),
    resetDrill: () => set({ drillPath: [] }),
    setTab: (tab) => set({ tab }),
    setBasemap: (basemap) => set({ basemap }),
}));
