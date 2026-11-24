import { requireGisSession } from "@/application/composition/auth";
import { thematic } from "@/application/composition/thematic";
import { requireGisRead } from "@/application/policies/gis-access";
import { parseThematicDatasetId, parseThematicDatasetRowsQuery } from "@/shared/contracts/gis/endpoint-manifest";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/gis/thematic/datasets/:id/rows?parent=` — pindah dari Nest `ThematicController`
 * ke route handler Next (ADR 0001). Baris dataset + nama wilayah untuk datatable;
 * `?parent=` mempersempit ke anak kode tersebut. Dataset tak dikenal → 404.
 * Read-only: user internal yang login (sesi NextAuth, bukan API key).
 */
export const GET = withErrorMapping(
  async (request, { params }: { params: Promise<{ id: string }> }) => {
    requireGisRead(await requireGisSession());
    const { id } = await params;
    const query = parseThematicDatasetRowsQuery(new URL(request.url).searchParams);
    return Response.json(await thematic().datasetRows({ datasetId: parseThematicDatasetId(id), ...query }), {
      headers: { "Cache-Control": "no-store" },
    });
  },
);
