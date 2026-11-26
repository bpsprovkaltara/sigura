import { requireGisSession } from "@/application/composition/auth";
import { wilkerstat } from "@/application/composition/wilkerstat";
import { requireGisAdmin } from "@/application/policies/gis-access";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/gis/wilkerstat/versions/:code/masters/:dataset/batches` — pindah dari Nest
 * `WilkerstatController.listMasterBatches`. ADMIN saja; riwayat batch termasuk yang disupersede.
 */
export const GET = withErrorMapping(async (_request, { params }: { params: Promise<{ code: string; dataset: string }> }) => {
  requireGisAdmin(await requireGisSession());
  const { code, dataset } = await params;
  return Response.json(await wilkerstat().listMasterBatches(code, dataset), {
    headers: { "Cache-Control": "no-store" },
  });
});
