import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

/**
 * Internal destination for the browser GIS proxy rewrite.
 *
 * The public URL stays under /api/gis/:path+. Next route handlers under /api/gis
 * (static such as /api/gis/areas and dynamic such as /api/gis/thematic/datasets/[id])
 * are resolved first; unmatched GIS URLs are rewritten here by the fallback rewrite.
 */
const GIS_URL = process.env.GIS_URL ?? "http://localhost:4000";

async function proxy(
    req: NextRequest,
    { params }: { params: Promise<{ path: string[] }> }
) {
    const rawToken = await getToken({ req, raw: true });
    if (!rawToken) {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { path } = await params;
    const url = `${GIS_URL}/${path.join("/")}${req.nextUrl.search}`;

    const headers: Record<string, string> = {
        authorization: `Bearer ${rawToken}`,
    };
    if (process.env.GIS_API_KEY) headers["x-api-key"] = process.env.GIS_API_KEY;
    const contentType = req.headers.get("content-type");
    if (contentType) headers["content-type"] = contentType;

    const upstream = await fetch(url, {
        method: req.method,
        headers,
        body: req.method === "GET" || req.method === "HEAD" ? undefined : req.body,
        // @ts-expect-error -- duplex wajib untuk streaming request body (Node/Bun fetch)
        duplex: "half",
    });

    return new Response(upstream.body, {
        status: upstream.status,
        headers: {
            "content-type": upstream.headers.get("content-type") ?? "application/json",
            "cache-control": upstream.headers.get("cache-control") ?? "no-store",
        },
    });
}

export { proxy as GET, proxy as POST, proxy as PATCH, proxy as DELETE };
