"use client";

import type { CategoricalChoropleth } from "@/lib/gis-client";
import { CATEGORY_COLORS, COLORS, NO_DATA_COLOR, nf } from "./map-style";
import type { NumericValues } from "./useThematicMapLibre";

function Swatch({ color }: { color: string }) {
    return <span className="inline-block h-3 w-5 border border-foreground/20" style={{ backgroundColor: color }} />;
}

function NoDataRow() {
    return (
        <div className="flex items-center gap-2 py-0.5">
            <Swatch color={NO_DATA_COLOR} />
            <span>Tidak ada data</span>
        </div>
    );
}

// opacity-99: di layar 2x, kartu buram penuh membuat Chromium headless mengosongkan sebagian kanvas peta.
// Di ponsel legenda di atas, karena atribusi peta memenuhi sisi bawah.
const LEGEND_CLASS =
    "absolute left-3 opacity-99 max-sm:top-3 sm:bottom-3 max-h-[60%] max-w-[70%] overflow-y-auto border border-foreground bg-card p-3 text-xs";

export function NumericLegend({ choropleth, label, unit }: { choropleth: NumericValues; label: string; unit?: string }) {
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
            <div className="mb-1.5 font-medium">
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
