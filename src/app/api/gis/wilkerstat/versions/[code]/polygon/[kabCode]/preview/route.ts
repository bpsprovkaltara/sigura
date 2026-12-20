import { requireGisSession } from "@/application/composition/auth";
import { wilkerstat } from "@/application/composition/wilkerstat";
import { requireGisAdmin } from "@/application/policies/gis-access";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PreviewContext = { params: Promise<{ code: string; kabCode: string }> };

export const GET = withErrorMapping(async (request, { params }: PreviewContext) => {
  requireGisAdmin(await requireGisSession());
  const { code, kabCode } = await params;
  const query = new URL(request.url).searchParams;
  const layers = [...query.getAll("layer"), ...query.getAll("layer[]")];
  const layer = layers.length === 0 ? "SUB_SLS" : layers.join(",");
  return Response.json(await wilkerstat().polygonPreview(code, kabCode, layer), {
    headers: { "Cache-Control": "no-store" },
  });
});
