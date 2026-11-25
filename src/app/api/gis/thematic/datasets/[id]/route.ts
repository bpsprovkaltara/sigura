import { requireGisSession } from "@/application/composition/auth";
import { thematic } from "@/application/composition/thematic";
import { requireGisAdmin } from "@/application/policies/gis-access";
import { readJsonBody } from "@/interface-adapters/http/json-body";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { parseThematicDatasetId } from "@/shared/contracts/gis/endpoint-manifest";
import { parseThematicUpdateBody } from "@/shared/contracts/gis/thematic-mutations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `PATCH /api/gis/thematic/datasets/:id` — pindah dari Nest `ThematicController.updateDataset`.
 * ADMIN saja; metadata dan label kolom.
 */
export const PATCH = withErrorMapping(async (request, { params }: { params: Promise<{ id: string }> }) => {
  requireGisAdmin(await requireGisSession());
  const { id } = await params;
  const body = parseThematicUpdateBody(await readJsonBody(request));
  return Response.json(await thematic().updateDataset(parseThematicDatasetId(id), body), {
    headers: { "Cache-Control": "no-store" },
  });
});

/**
 * `DELETE /api/gis/thematic/datasets/:id` — pindah dari Nest `ThematicController.deleteDataset`.
 * ADMIN saja.
 */
export const DELETE = withErrorMapping(async (_request, { params }: { params: Promise<{ id: string }> }) => {
  requireGisAdmin(await requireGisSession());
  const { id } = await params;
  return Response.json(await thematic().deleteDataset(parseThematicDatasetId(id)), {
    headers: { "Cache-Control": "no-store" },
  });
});
