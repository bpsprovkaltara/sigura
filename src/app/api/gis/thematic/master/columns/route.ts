import { requireGisSession } from "@/application/composition/auth";
import { thematic } from "@/application/composition/thematic";
import { requireGisRead } from "@/application/policies/gis-access";
import { parseThematicMasterColumnsQuery } from "@/shared/contracts/gis/endpoint-manifest";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/gis/thematic/master/columns?level=` — pindah dari Nest `ThematicController`
 * ke route handler Next (ADR 0001). Daftar kolom master wilkerstat (dari `Area.attrs`)
 * yang bisa dipakai sebagai kolom choropleth untuk level tsb.; level tanpa definisi → [].
 * Read-only: user internal yang login (sesi NextAuth, bukan API key).
 */
export const GET = withErrorMapping(async (request) => {
  requireGisRead(await requireGisSession());
  const query = parseThematicMasterColumnsQuery(new URL(request.url).searchParams);
  return Response.json(await thematic().masterColumns(query.level), {
    headers: { "Cache-Control": "no-store" },
  });
});
