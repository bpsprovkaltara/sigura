import { requireGisSession } from "@/application/composition/auth";
import { wilkerstat } from "@/application/composition/wilkerstat";
import { requireGisAdmin } from "@/application/policies/gis-access";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/gis/wilkerstat/batches/:batchId/files/:fileId` — pindah dari Nest
 * `WilkerstatController.downloadSourceFile`. ADMIN saja; nama file dibangun sistem.
 */
export const GET = withErrorMapping(async (_request, { params }: { params: Promise<{ batchId: string; fileId: string }> }) => {
  requireGisAdmin(await requireGisSession());
  const { batchId, fileId } = await params;
  const file = await wilkerstat().downloadSourceFile(batchId, fileId);
  const bytes = new Uint8Array(file.bytes ?? new Uint8Array());
  return new Response(bytes, {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": `attachment; filename="${file.fileName}"`,
      "Cache-Control": "no-store",
    },
  });
});
