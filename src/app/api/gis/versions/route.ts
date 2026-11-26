import { requireGisSession } from "@/application/composition/auth";
import { wilkerstat } from "@/application/composition/wilkerstat";
import { requireGisRead } from "@/application/policies/gis-access";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/gis/versions` — pindah dari Nest `WilkerstatController.listVersions`.
 * User internal yang login (sesi NextAuth), bukan API key.
 */
export const GET = withErrorMapping(async () => {
  requireGisRead(await requireGisSession());
  return Response.json(await wilkerstat().listVersions(), {
    headers: { "Cache-Control": "no-store" },
  });
});
