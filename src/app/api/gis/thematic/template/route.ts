import { requireGisSession } from "@/application/composition/auth";
import { thematic } from "@/application/composition/thematic";
import { requireGisRead } from "@/application/policies/gis-access";
import { parseThematicTemplateQuery } from "@/shared/contracts/gis/endpoint-manifest";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/gis/thematic/template?version=&level=&parent=` — pindah dari Nest
 * `ThematicController` ke route handler Next (ADR 0001). Mengunduh xlsx berisi kode +
 * nama wilayah dari master versi/level tsb. (kolom indikator kosong untuk diisi user).
 * Read-only: user internal yang login (sesi NextAuth, bukan API key). Cakupan > 20.000
 * baris ditolak 400 — persempit dengan `parent`.
 */
export const GET = withErrorMapping(async (request) => {
  requireGisRead(await requireGisSession());
  const query = parseThematicTemplateQuery(new URL(request.url).searchParams);
  const { filename, contentType, buffer } = await thematic().buildTemplate(query);
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(buffer.byteLength),
      "Cache-Control": "no-store",
    },
  });
});
