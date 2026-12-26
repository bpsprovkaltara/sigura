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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { useThematicMapStore, MASTER_DATASET_ID, type ThematicTab } from "@/modules/thematic/store";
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
        <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
            <aside
                aria-label="Kontrol peta"
                className="flex flex-col gap-5 border-b p-4 sm:p-6 lg:w-80 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0"
            >
                <ToggleGroup
                    type="single"
                    aria-label="Tampilan"
                    className="w-fit"
                    value={tab}
                    onValueChange={(value) => value && setTab(value as ThematicTab)}
                >
                    <ToggleGroupItem value="map">Peta</ToggleGroupItem>
                    <ToggleGroupItem value="table">Tabel</ToggleGroupItem>
                    <ToggleGroupItem value="import">Impor</ToggleGroupItem>
                </ToggleGroup>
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

            {/* Map tetap ter-mount di DOM (bukan unmount saat tab tabel) — hindari re-init MapLibre */}
            <div className={cn("relative min-h-[26rem] min-w-0 flex-1 animate-in fade-in-0 duration-base ease-out", tab !== "map" && "hidden")}>
                {/* `!`: CSS MapLibre memaksa position relative pada kontainernya */}
                <div ref={mapContainer} className="absolute! inset-0" />
                {!geojson.data && geojson.isLoading ? (
                    <Skeleton className="absolute inset-0 h-full w-full" />
                ) : (
                    (geojson.isLoading || isChoroplethLoading) && (
                        <div className="absolute top-3 left-3 border border-foreground bg-card px-3 py-1.5 text-sm" role="status">
                            Memuat...
                        </div>
                    )
                )}
                {geojson.isError && (
                    <Alert variant="danger" className="absolute top-3 left-3 w-auto max-w-[calc(100%-5rem)]">
                        <AlertDescription>
                            Gagal memuat batas wilayah. Periksa layanan GIS ({(geojson.error as Error).message}).
                        </AlertDescription>
                    </Alert>
                )}
                {activeNumeric && (
                    <NumericLegend choropleth={activeNumeric} label={activeColumnLabel} unit={activeColumnUnit} />
                )}
                {activeCategorical && <CategoricalLegend choropleth={activeCategorical} label={activeColumnLabel} />}
            </div>
            {tab !== "map" && (
                <div key={tab} className="min-w-0 flex-1 p-4 sm:p-6 lg:overflow-y-auto animate-in fade-in-0 duration-base ease-out">
                    {tab === "table" ? <ThematicDataTable /> : <ThematicImportPanel />}
                </div>
            )}
        </div>
    );
}
