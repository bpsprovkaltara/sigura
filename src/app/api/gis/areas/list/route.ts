import { areas } from "@/application/composition/areas";
import { requireGisRead } from "@/application/policies/gis-access";
import { parseAreaPageQuery } from "@/shared/contracts/gis/endpoint-manifest";
import { currentActor } from "@/application/composition/auth";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorMapping(async (request) => {
  requireGisRead(await currentActor());
  return Response.json(await areas().listPage(parseAreaPageQuery(new URL(request.url).searchParams)));
});
