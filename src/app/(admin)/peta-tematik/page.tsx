"use client";

import { ThematicMap } from "@/components/thematic-map/ThematicMap";

/** Halaman Peta Tematik (admin) — choropleth drill-down dari GIS service. */
export default function PetaTematikPage() {
    return (
        <div className="container mx-auto flex h-[calc(100vh-4rem)] flex-col gap-4 p-4">
            <div>
                <h1 className="text-2xl font-bold">Peta Tematik</h1>
                <p className="text-sm text-muted-foreground">
                    Visualisasi data tematik per wilayah — klik wilayah untuk drill-down.
                </p>
            </div>
            <ThematicMap />
        </div>
    );
}
