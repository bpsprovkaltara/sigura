import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { homeForRole } from "@/lib/role-home";

const ADMIN_ONLY = ["/kegiatan", "/users"];
const ADMIN_OR_SUPERVISOR = ["/peta-tematik", "/wilkerstat"];

function matches(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });

  if (!token) {
    // Halaman depan publik; pengguna yang sudah masuk diarahkan oleh app/page.tsx.
    if (pathname === "/") return NextResponse.next();

    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const role = token.role as string | undefined;

  if (matches(pathname, ADMIN_ONLY) && role !== "ADMIN") {
    return NextResponse.redirect(new URL(homeForRole(role), req.url));
  }

  if (matches(pathname, ADMIN_OR_SUPERVISOR) && role !== "ADMIN" && role !== "SUPERVISOR") {
    return NextResponse.redirect(new URL(homeForRole(role), req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Berkas di akar public/ (ikon, manifest, sw.js, workbox-*.js, fallback-*.js) harus terbuka tanpa sesi.
    "/((?!api|login|offline|isi|_next/static|_next/image|images|icons|[^/]+\\.(?:js|json|png|ico)$).*)",
  ],
};
