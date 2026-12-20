import { requireGisSession } from "@/application/composition/auth";
import { wilkerstat } from "@/application/composition/wilkerstat";
import { requireGisAdmin } from "@/application/policies/gis-access";
import { readPolygonImportUpload } from "@/interface-adapters/http/multipart/polygon-import";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PolygonContext = { params: Promise<{ code: string; kabCode: string }> };

export const GET = withErrorMapping(async (_request, { params }: PolygonContext) => {
  requireGisAdmin(await requireGisSession());
  const { code, kabCode } = await params;
  return Response.json(await wilkerstat().polygonStatus(code, kabCode), {
    headers: { "Cache-Control": "no-store" },
  });
});

export const POST = withErrorMapping(async (request, { params }: PolygonContext) => {
  const actor = requireGisAdmin(await requireGisSession());
  const { code, kabCode } = await params;
  const files = await readPolygonImportUpload(request);
  return Response.json(await wilkerstat().importPolygon(code, kabCode, files, actor.id), {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
});
