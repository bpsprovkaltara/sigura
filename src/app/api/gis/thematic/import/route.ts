import { requireGisSession } from "@/application/composition/auth";
import { thematic } from "@/application/composition/thematic";
import { requireGisAdmin } from "@/application/policies/gis-access";
import { readThematicImportUpload } from "@/interface-adapters/http/multipart/thematic-import";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `POST /api/gis/thematic/import` — pindah dari Nest `ThematicController.dryRun`
 * (ADR 0001). ADMIN saja; unggahan multipart field `file` + `version`.
 * Ukuran dan Content-Type ditolak sebelum `formData()`.
 */
export const POST = withErrorMapping(async (request) => {
  requireGisAdmin(await requireGisSession());
  const { buffer, version } = await readThematicImportUpload(request);
  return Response.json(await thematic().dryRun(buffer, version), {
    headers: { "Cache-Control": "no-store" },
  });
});
