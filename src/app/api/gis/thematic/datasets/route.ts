import { requireGisSession } from "@/application/composition/auth";
import { thematic } from "@/application/composition/thematic";
import { requireGisRead } from "@/application/policies/gis-access";
import { parseThematicDatasetsQuery } from "@/shared/contracts/gis/endpoint-manifest";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/gis/thematic/datasets` — pindah dari Nest `ThematicController` ke route
 * handler Next (ADR 0001). Read-only: user internal yang login (sesi NextAuth, bukan
 * API key). `?version=` dan `?level=` opsional; dijalankan lewat client GIS.
 */
export const GET = withErrorMapping(async (request) => {
  requireGisRead(await requireGisSession());
  const query = parseThematicDatasetsQuery(new URL(request.url).searchParams);
  return Response.json(await thematic().listDatasets(query), {
    headers: { "Cache-Control": "no-store" },
  });
});
