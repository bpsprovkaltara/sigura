import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

/**
 * Proxy ke GIS service (services/gis).
 *
 * Alasan: (1) session token NextAuth = cookie httpOnly, tidak bisa dibaca
 * client JS — diteruskan di sini sebagai Bearer untuk JwtGuard; (2) API key
 * GIS tetap di server (GIS_API_KEY), tidak pernah masuk bundle browser.
 *
 * Semua request wajib punya session login (audience internal). Saat portal
 * publik dibuka nanti, longgarkan GET read-only di sini.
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
