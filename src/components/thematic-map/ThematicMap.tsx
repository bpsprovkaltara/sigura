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

import { useCallback, useEffect, useMemo, useState } from "react";
import { Map as MapIconLucide, Table2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useThematicMapStore, MASTER_DATASET_ID } from "@/modules/thematic/store";
import {
    DRILL_LEVELS,
    useAreasGeoJSON,
    useChoropleth,
    useDatasets,
    useMasterChoropleth,
    useMasterColumns,
    useVersions,
    type CategoricalChoropleth,
} from "@/lib/gis-client";
import { ThematicDataTable } from "./ThematicDataTable";
import { ThematicImportPanel } from "./ThematicImportPanel";
import { DrillBreadcrumb, ThematicSelectors } from "./ThematicControls";
import { CategoricalLegend, NumericLegend } from "./ThematicLegend";
import { ThematicStats, computeStats } from "./ThematicStats";
import { useThematicMapLibre, type NumericValues } from "./useThematicMapLibre";

export function ThematicMap() {
    /** Nama area yang pernah diklik — untuk label breadcrumb */
    const [nameByCode, setNameByCode] = useState(() => new Map<string, string>());

    const { versionCode, datasetId, columnKey, drillPath, tab, basemap, setVersionCode, pushDrill, jumpToDepth, setTab } =
        useThematicMapStore();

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

    let activeNumeric: NumericValues | null = null;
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

    const stats = useMemo(
        () => computeStats(activeNumeric, activeCategorical, nameByCodeVisible),
        [activeNumeric, activeCategorical, nameByCodeVisible]
    );

    const rememberAreaName = useCallback((code: string, name: string) => {
        setNameByCode((current) => {
            const next = new Map(current);
            next.set(code, name);
            return next;
        });
    }, []);

    const mapContainer = useThematicMapLibre({
        geojson: geojson.data,
        basemap,
        activeNumeric,
        activeCategorical,
        datasetLevelIdx,
        onDrill: pushDrill,
        onAreaClick: rememberAreaName,
    });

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
                    <ThematicSelectors
                        versions={versions.data}
                        datasets={datasets.data}
                        masterColumns={masterColumnsQuery.data}
                        dataset={dataset}
                        isMaster={isMaster}
                    />
                    <DrillBreadcrumb level={level} nameByCode={nameByCode} lockedBy={drillLocked ? dataset : null} />
                    {stats && <ThematicStats stats={stats} label={activeColumnLabel} unit={activeColumnUnit} />}
                </aside>

                {/* Konten utama: tab Peta / Tabel */}
                <div className="min-w-0 flex-1">
                    <div className="relative h-full min-h-[420px] overflow-hidden rounded-lg border">
                        {/* Map tetap ter-mount di DOM (bukan unmount saat tab tabel) — hindari re-init MapLibre */}
                        <div className={tab === "map" ? "h-full w-full animate-in fade-in-0 duration-base ease-out" : "hidden"}>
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
                                <NumericLegend choropleth={activeNumeric} label={activeColumnLabel} unit={activeColumnUnit} />
                            )}
                            {activeCategorical && <CategoricalLegend choropleth={activeCategorical} label={activeColumnLabel} />}
                        </div>
                        {tab === "table" && (
                            <div className="h-full w-full overflow-hidden p-3 animate-in fade-in-0 duration-base ease-out">
                                <ThematicDataTable />
                            </div>
                        )}
                        {tab === "import" && (
                            <div className="h-full w-full overflow-y-auto p-4 animate-in fade-in-0 duration-base ease-out">
                                <ThematicImportPanel />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
