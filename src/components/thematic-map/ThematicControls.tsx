"use client";

import { ChevronRight, Home } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useThematicMapStore, MASTER_DATASET_ID, type Basemap } from "@/modules/thematic/store";
import type { AreaLevel, useDatasets, useMasterColumns, useVersions } from "@/lib/gis-client";
import { statusEntry } from "@/lib/labels";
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
        <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="tema-versi">Versi wilkerstat</Label>
                <Select value={versionCode ?? ""} onValueChange={setVersionCode}>
                    <SelectTrigger id="tema-versi" className="w-full">
                        <SelectValue placeholder="Versi wilkerstat" />
                    </SelectTrigger>
                    <SelectContent>
                        {versions?.map((v) => (
                            <SelectItem key={v.id} value={v.code}>
                                {v.code} ({statusEntry("versi", v.status).label})
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            <div className="flex flex-col gap-1.5">
                <Label htmlFor="tema-dataset">Dataset tematik</Label>
                <Select value={datasetId ?? ""} onValueChange={setDatasetId} disabled={!versionCode}>
                    <SelectTrigger id="tema-dataset" className="w-full">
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
                <Label htmlFor="tema-indikator">Indikator</Label>
                <Select
                    value={columnKey ?? ""}
                    onValueChange={setColumnKey}
                    disabled={isMaster ? !masterColumns?.length : !dataset}
                >
                    <SelectTrigger id="tema-indikator" className="w-full">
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
                <Label htmlFor="tema-basemap">Peta dasar</Label>
                <Select value={basemap} onValueChange={(v) => setBasemap(v as Basemap)}>
                    <SelectTrigger id="tema-basemap" className="w-full">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="peta">Peta</SelectItem>
                        <SelectItem value="polos">Polos</SelectItem>
                        <SelectItem value="osm">OpenStreetMap</SelectItem>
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
            <nav aria-label="Jejak wilayah" className="flex flex-wrap items-center gap-1 border-t pt-4 text-sm text-muted-foreground">
                <button
                    type="button"
                    onClick={() => jumpToDepth(0)}
                    className="flex items-center gap-1 px-1 py-1 hover:text-foreground"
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
                            className="px-1 py-1 hover:text-foreground"
                        >
                            {nameByCode.get(code) ?? code}
                        </button>
                    </span>
                ))}
                <Badge variant="outline" className="ml-1">Level: {LEVEL_LABEL[level]}</Badge>
            </nav>

            {lockedBy && (
                <Alert variant="info">
                    <AlertDescription>
                        Drill-down berhenti di level {LEVEL_LABEL[lockedBy.level]}, level terdalam dataset
                    &quot;{lockedBy.name}&quot;.
                    </AlertDescription>
                </Alert>
            )}
        </>
    );
}
