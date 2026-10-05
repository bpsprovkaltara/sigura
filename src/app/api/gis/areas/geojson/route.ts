import { areas } from "@/application/composition/areas";
import { requireGisRead } from "@/application/policies/gis-access";
import { parseAreaQuery } from "@/shared/contracts/gis/endpoint-manifest";
import { requireInternalUser } from "@/infrastructure/auth/require-internal-user";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorMapping(async (request) => {
  requireGisRead(await requireInternalUser());
  const result = await areas().geojson(parseAreaQuery(new URL(request.url).searchParams));
  return Response.json(result.featureCollection, {
    headers: { "Cache-Control": result.cacheable ? "public, max-age=31536000, immutable" : "no-store" },
  });
});
