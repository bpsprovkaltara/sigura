import { requireGisSession } from "@/application/composition/auth";
import { thematic } from "@/application/composition/thematic";
import { requireGisRead } from "@/application/policies/gis-access";
import { parseThematicDatasetChoroplethQuery, parseThematicDatasetId } from "@/shared/contracts/gis/endpoint-manifest";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/gis/thematic/datasets/:id/choropleth?column=` — pindah dari Nest
 * `ThematicController` ke route handler Next (ADR 0001). Nilai numerik per kode wilayah
 * + quantile breaks 5 kelas untuk satu kolom dataset. `column` wajib (400 sebelum dataset
 * dicari); tanpa nilai numerik → 400. Read-only: user internal yang login (sesi NextAuth).
 */
export const GET = withErrorMapping(
  async (request, { params }: { params: Promise<{ id: string }> }) => {
    requireGisRead(await requireGisSession());
    const { id } = await params;
    const query = parseThematicDatasetChoroplethQuery(new URL(request.url).searchParams);
    return Response.json(await thematic().datasetChoropleth({ datasetId: parseThematicDatasetId(id), ...query }), {
      headers: { "Cache-Control": "no-store" },
    });
  },
);
