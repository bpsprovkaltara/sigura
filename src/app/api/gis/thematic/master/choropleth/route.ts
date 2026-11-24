import { requireGisSession } from "@/application/composition/auth";
import { thematic } from "@/application/composition/thematic";
import { requireGisRead } from "@/application/policies/gis-access";
import { parseThematicMasterChoroplethQuery } from "@/shared/contracts/gis/endpoint-manifest";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/gis/thematic/master/choropleth?version=&level=&column=&parent=` — pindah dari
 * Nest `ThematicController` ke route handler Next (ADR 0001). Choropleth dari `Area.attrs`
 * master: kolom numerik → nilai + quantile breaks; kolom kategorik → nilai + daftar kelas.
 * Versi tak dikenal → 404; kolom tak tersedia untuk level → 400. Read-only: user internal
 * yang login (sesi NextAuth, bukan API key).
 */
export const GET = withErrorMapping(async (request) => {
  requireGisRead(await requireGisSession());
  const query = parseThematicMasterChoroplethQuery(new URL(request.url).searchParams);
  return Response.json(await thematic().masterChoropleth(query), {
    headers: { "Cache-Control": "no-store" },
  });
});
