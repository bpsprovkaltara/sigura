import { areas } from "@/application/composition/areas";
import { requireGisRead } from "@/application/policies/gis-access";
import { parseAreaQuery } from "@/shared/contracts/gis/endpoint-manifest";
import { requireInternalUser } from "@/infrastructure/auth/require-internal-user";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorMapping(async (request) => {
  requireGisRead(await requireInternalUser());
  return Response.json(await areas().list(parseAreaQuery(new URL(request.url).searchParams)));
});
