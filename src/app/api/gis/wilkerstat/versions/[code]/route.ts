import { requireGisSession } from "@/application/composition/auth";
import { wilkerstat } from "@/application/composition/wilkerstat";
import { requireGisAdmin } from "@/application/policies/gis-access";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/gis/wilkerstat/versions/:code` — pindah dari Nest `WilkerstatController.versionDetail`.
 * ADMIN saja; laporan readiness (fail-closed: releasable hanya DRAFT tanpa blocker).
 */
export const GET = withErrorMapping(async (_request, { params }: { params: Promise<{ code: string }> }) => {
  requireGisAdmin(await requireGisSession());
  const { code } = await params;
  return Response.json(await wilkerstat().report(code), {
    headers: { "Cache-Control": "no-store" },
  });
});
