"use client";

import { Layers } from "lucide-react";
import type { CategoricalChoropleth } from "@/lib/gis-client";
import { CATEGORY_COLORS, COLORS, NO_DATA_COLOR, nf } from "./map-style";
import type { NumericChoropleth } from "./useThematicMapLibre";

function Swatch({ color }: { color: string }) {
    return <span className="inline-block h-3 w-5 rounded-sm border border-black/10" style={{ backgroundColor: color }} />;
}

function NoDataRow() {
    return (
        <div className="flex items-center gap-2 py-0.5">
            <Swatch color={NO_DATA_COLOR} />
            <span>Tidak ada data</span>
        </div>
    );
}

const LEGEND_CLASS = "absolute bottom-3 left-3 rounded-md bg-background/95 p-3 text-xs shadow-md";

export function NumericLegend({ choropleth, label, unit }: { choropleth: NumericChoropleth; label: string; unit?: string }) {
    return (
        <div className={LEGEND_CLASS}>
            <div className="mb-1.5 font-medium">
                {label}
                {unit ? ` (${unit})` : ""}
            </div>
            {COLORS.map((color, i) => (
                <div key={color} className="flex items-center gap-2 py-0.5">
                    <Swatch color={color} />
                    <span>
                        {nf.format(choropleth.breaks[i])} – {nf.format(choropleth.breaks[i + 1])}
                    </span>
                </div>
            ))}
            <NoDataRow />
        </div>
    );
}

export function CategoricalLegend({ choropleth, label }: { choropleth: CategoricalChoropleth; label: string }) {
    return (
        <div className={LEGEND_CLASS}>
            <div className="mb-1.5 flex items-center gap-1.5 font-medium">
                <Layers className="h-3.5 w-3.5" />
                {label}
            </div>
            {choropleth.categories.map((cat, i) => (
                <div key={cat} className="flex items-center gap-2 py-0.5">
                    <Swatch color={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    <span>{cat}</span>
                </div>
            ))}
            <NoDataRow />
        </div>
    );
}
