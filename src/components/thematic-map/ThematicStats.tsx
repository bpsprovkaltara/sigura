"use client";

import type { CategoricalChoropleth } from "@/lib/gis-client";
import { categoryColor, nf } from "./map-style";
import type { NumericValues } from "./useThematicMapLibre";

export type ThematicStatsData =
    | { kind: "numeric"; min: number; max: number; avg: number; total: number; top5: { code: string; name: string; value: number }[] }
    | { kind: "categorical"; counts: { category: string; count: number; color: string }[] };

/** Ringkasan indikator aktif; nama wilayah dari geometri yang sedang tampil. */
export function computeStats(
    activeNumeric: NumericValues | null,
    activeCategorical: CategoricalChoropleth | null,
    nameByCode: Map<string, string>
): ThematicStatsData | null {
    if (activeNumeric) {
        const entries = Object.entries(activeNumeric.values);
        if (entries.length === 0) return null;
        const vals = entries.map(([, v]) => v);
        const total = vals.reduce((a, b) => a + b, 0);
        const min = Math.min(...vals);
        const max = Math.max(...vals);
        const avg = total / vals.length;
        const top5 = [...entries]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([code, v]) => ({ code, name: nameByCode.get(code) ?? code, value: v }));
        return { kind: "numeric", min, max, avg, total, top5 };
    }
    if (activeCategorical) {
        const counts = new Map<string, number>();
        for (const cat of Object.values(activeCategorical.values)) {
            counts.set(cat, (counts.get(cat) ?? 0) + 1);
        }
        return {
            kind: "categorical",
            counts: [...counts.entries()]
                .sort((a, b) => b[1] - a[1])
                .map(([category, count]) => ({ category, count, color: categoryColor(activeCategorical.categories, category) })),
        };
    }
    return null;
}

export function ThematicStats({ stats, label, unit }: { stats: ThematicStatsData; label: string; unit?: string }) {
    return (
        <div className="flex flex-col gap-2 rounded-lg border p-3">
            <span className="text-xs font-medium text-muted-foreground">
                Statistik {label}
                {unit ? ` (${unit})` : ""}
            </span>
            {stats.kind === "numeric" ? (
                <>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded bg-muted px-2 py-1.5">
                            <div className="text-muted-foreground">Min</div>
                            <div className="font-medium">{nf.format(stats.min)}</div>
                        </div>
                        <div className="rounded bg-muted px-2 py-1.5">
                            <div className="text-muted-foreground">Maks</div>
                            <div className="font-medium">{nf.format(stats.max)}</div>
                        </div>
                        <div className="rounded bg-muted px-2 py-1.5">
                            <div className="text-muted-foreground">Rata-rata</div>
                            <div className="font-medium">{nf.format(stats.avg)}</div>
                        </div>
                        <div className="rounded bg-muted px-2 py-1.5">
                            <div className="text-muted-foreground">Total</div>
                            <div className="font-medium">{nf.format(stats.total)}</div>
                        </div>
                    </div>
                    <div className="flex flex-col gap-1 text-xs">
                        <span className="text-muted-foreground">Top 5</span>
                        {stats.top5.map((t, i) => (
                            <div key={t.code} className="flex items-center justify-between gap-2">
                                <span className="truncate">{i + 1}. {t.name}</span>
                                <span className="font-medium">{nf.format(t.value)}</span>
                            </div>
                        ))}
                    </div>
                </>
            ) : (
                <div className="flex flex-col gap-1 text-xs">
                    {stats.counts.map(({ category, count, color }) => (
                        <div key={category} className="flex items-center gap-2">
                            <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
                            <span className="flex-1 truncate">{category}</span>
                            <span className="font-medium">{count}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
