import { requireGisSession } from "@/application/composition/auth";
import { wilkerstat } from "@/application/composition/wilkerstat";
import { requireGisAdmin } from "@/application/policies/gis-access";
import { readMasterImportUpload } from "@/interface-adapters/http/multipart/master-import";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { parseMasterRowsQuery } from "@/shared/contracts/gis/endpoint-manifest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type MasterContext = { params: Promise<{ code: string; dataset: string }> };

/**
 * `GET /api/gis/wilkerstat/versions/:code/masters/:dataset` — pindah dari Nest
 * `WilkerstatController.listMasterRows`. ADMIN saja; baris batch current.
 */
export const GET = withErrorMapping(async (request, { params }: MasterContext) => {
  requireGisAdmin(await requireGisSession());
  const { code, dataset } = await params;
  return Response.json(
    await wilkerstat().listMasterRows(code, dataset, parseMasterRowsQuery(new URL(request.url).searchParams)),
    { headers: { "Cache-Control": "no-store" } },
  );
});

/**
 * `POST /api/gis/wilkerstat/versions/:code/masters/:dataset` — pindah dari Nest
 * `WilkerstatController.importMaster`. ADMIN saja; unggahan multipart field `file`.
 * Ukuran dan Content-Type ditolak sebelum `formData()`.
 */
export const POST = withErrorMapping(async (request, { params }: MasterContext) => {
  const actor = requireGisAdmin(await requireGisSession());
  const { code, dataset } = await params;
  const file = await readMasterImportUpload(request);
  const result = await wilkerstat().importMaster(code, dataset, file, actor.id);
  return Response.json(result, {
    status: result.alreadyApplied ? 200 : 201,
    headers: { "Cache-Control": "no-store" },
  });
});
