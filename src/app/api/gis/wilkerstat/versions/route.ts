import { requireGisSession } from "@/application/composition/auth";
import { wilkerstat } from "@/application/composition/wilkerstat";
import { requireGisAdmin } from "@/application/policies/gis-access";
import { readJsonBody } from "@/interface-adapters/http/json-body";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { parseCreateVersionBody } from "@/shared/contracts/gis/wilkerstat-lifecycle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `POST /api/gis/wilkerstat/versions` — pindah dari Nest `WilkerstatController.createVersion`.
 * ADMIN saja; body `{ code }` format tahun.semester (titik atau underscore).
 */
export const POST = withErrorMapping(async (request) => {
  requireGisAdmin(await requireGisSession());
  const code = parseCreateVersionBody(await readJsonBody(request));
  return Response.json(await wilkerstat().createVersion(code), {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
});
