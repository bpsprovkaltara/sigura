"use client";

import { ThematicMap } from "@/components/thematic-map/ThematicMap";

/** Halaman Peta Tematik (admin) — choropleth drill-down dari GIS service. */
export default function PetaTematikPage() {
    return (
        <div className="flex h-[calc(100dvh-9.5rem)] w-full flex-col gap-4 p-4 md:h-[calc(100dvh-5rem)]">
            <div>
                <h1 className="text-2xl font-bold">Peta Tematik</h1>
                <p className="text-sm text-muted-foreground">
                    Visualisasi data tematik per wilayah — klik wilayah untuk drill-down, atau buka
                    tab Tabel untuk datatable.
                </p>
            </div>
            <ThematicMap />
        </div>
    );
}
