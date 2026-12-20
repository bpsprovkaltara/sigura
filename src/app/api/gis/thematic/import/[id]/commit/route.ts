import { requireGisSession } from "@/application/composition/auth";
import { thematic } from "@/application/composition/thematic";
import { requireGisAdmin } from "@/application/policies/gis-access";
import { readJsonBody } from "@/interface-adapters/http/json-body";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { parseThematicCommitBody, parseThematicImportId } from "@/shared/contracts/gis/thematic-mutations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `POST /api/gis/thematic/import/:id/commit` — pindah dari Nest `ThematicController.commit`.
 * ADMIN saja; mapping JSON; `createdById` dari session, bukan dari klien.
 */
export const POST = withErrorMapping(async (request, { params }: { params: Promise<{ id: string }> }) => {
  const actor = requireGisAdmin(await requireGisSession());
  const { id } = await params;
  const mapping = parseThematicCommitBody(await readJsonBody(request));
  return Response.json(await thematic().commit(parseThematicImportId(id), mapping, actor.id), {
    headers: { "Cache-Control": "no-store" },
  });
});
