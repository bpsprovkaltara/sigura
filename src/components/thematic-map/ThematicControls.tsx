"use client";

import { ChevronRight, Home, Info } from "lucide-react";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useThematicMapStore, MASTER_DATASET_ID, type Basemap } from "@/modules/thematic/store";
import type { AreaLevel, useDatasets, useMasterColumns, useVersions } from "@/lib/gis-client";
import { LEVEL_LABEL } from "./map-style";

type Dataset = NonNullable<ReturnType<typeof useDatasets>["data"]>[number];

interface ThematicSelectorsProps {
    versions: ReturnType<typeof useVersions>["data"];
    datasets: Dataset[] | undefined;
    masterColumns: ReturnType<typeof useMasterColumns>["data"];
    dataset: Dataset | null;
    isMaster: boolean;
}

/** Pilihan versi wilkerstat, dataset, indikator, dan basemap. */
export function ThematicSelectors({ versions, datasets, masterColumns, dataset, isMaster }: ThematicSelectorsProps) {
    const { versionCode, datasetId, columnKey, basemap, setVersionCode, setDatasetId, setColumnKey, setBasemap } =
        useThematicMapStore();

    return (
        <div className="flex flex-col gap-3 rounded-lg border p-3">
            <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Versi wilkerstat</span>
                <Select value={versionCode ?? ""} onValueChange={setVersionCode}>
                    <SelectTrigger>
                        <SelectValue placeholder="Versi wilkerstat" />
                    </SelectTrigger>
                    <SelectContent>
                        {versions?.map((v) => (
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
                        {datasets?.map((d) => (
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
                    disabled={isMaster ? !masterColumns?.length : !dataset}
                >
                    <SelectTrigger>
                        <SelectValue
                            placeholder={
                                isMaster && masterColumns?.length === 0
                                    ? "Tidak ada atribut di level ini"
                                    : "Pilih indikator"
                            }
                        />
                    </SelectTrigger>
                    <SelectContent>
                        {isMaster
                            ? masterColumns?.map((c) => (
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
    );
}

interface DrillBreadcrumbProps {
    level: AreaLevel;
    nameByCode: Map<string, string>;
    /** Dataset yang membatasi drill; tampilkan notice bila batasnya tercapai. */
    lockedBy: Dataset | null;
}

/** Breadcrumb drill-down dan notice batas level dataset. */
export function DrillBreadcrumb({ level, nameByCode, lockedBy }: DrillBreadcrumbProps) {
    const { drillPath, jumpToDepth } = useThematicMapStore();

    return (
        <>
            <div className="flex flex-wrap items-center gap-1 rounded-lg border p-3 text-sm text-muted-foreground">
                <button
                    type="button"
                    onClick={() => jumpToDepth(0)}
                    className="flex items-center gap-1 rounded px-1 transition-colors duration-fast ease-out hover:text-foreground"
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
                            className="rounded px-1 transition-colors duration-fast ease-out hover:text-foreground"
                        >
                            {nameByCode.get(code) ?? code}
                        </button>
                    </span>
                ))}
                <span className="ml-2 rounded bg-muted px-2 py-0.5 text-xs">Level: {LEVEL_LABEL[level]}</span>
            </div>

            {lockedBy && (
                <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
                    <Info className="h-4 w-4 shrink-0" />
                    Drill-down berhenti di level {LEVEL_LABEL[lockedBy.level]} — level terdalam dataset
                    &quot;{lockedBy.name}&quot;.
                </div>
            )}
        </>
    );
}
