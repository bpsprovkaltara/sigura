"use client";

import { PageContainer } from "@/components/layout/PageContainer";
import { ThematicMap } from "@/components/thematic-map/ThematicMap";

/** Halaman Peta Tematik (admin) — choropleth drill-down dari GIS service. */
export default function PetaTematikPage() {
    return (
        <PageContainer
            fill
            title="Peta Tematik"
            description="Klik wilayah untuk melihat tingkat di bawahnya."
        >
            <ThematicMap />
        </PageContainer>
    );
}
