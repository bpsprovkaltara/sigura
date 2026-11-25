import { requireGisSession } from "@/application/composition/auth";
import { wilkerstat } from "@/application/composition/wilkerstat";
import { requireGisAdmin } from "@/application/policies/gis-access";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `POST /api/gis/wilkerstat/versions/:code/release` — pindah dari Nest `WilkerstatController.release`.
 * ADMIN saja; transaksi panjang memakai client GIS (pool kecil) dan advisory lock.
 */
export const POST = withErrorMapping(async (_request, { params }: { params: Promise<{ code: string }> }) => {
  requireGisAdmin(await requireGisSession());
  const { code } = await params;
  return Response.json(await wilkerstat().release(code), {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
});
