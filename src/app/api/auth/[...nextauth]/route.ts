import NextAuth from "next-auth";
import { authOptions } from "@/lib/auth";
import { loginRateLimiter, getClientIdentifier } from "@/lib/rate-limit";
import { NextRequest, NextResponse } from "next/server";

const handler = NextAuth(authOptions);

type RouteContext = { params: Promise<{ nextauth: string[] }> };

async function GET(req: NextRequest, context: RouteContext) {
  const params = await context.params;
  return handler(req, { params });
}

// Wrap POST handler with rate limiting
async function POST(req: NextRequest, context: RouteContext) {
  const params = await context.params;

  // Only rate limit credential logins (not session refresh)
  const url = new URL(req.url);
  const isCredentialLogin = url.pathname.endsWith("/callback/credentials");

  if (isCredentialLogin) {
    const identifier = getClientIdentifier(req);
    const result = await loginRateLimiter.limit(identifier);

    if (!result.success) {
      return NextResponse.json(
        {
          error: "Too many login attempts. Please try again later.",
          retryAfter: Math.ceil((result.reset - Date.now()) / 1000),
        },
        {
          status: 429,
          headers: {
            "X-RateLimit-Limit": result.limit.toString(),
            "X-RateLimit-Remaining": result.remaining.toString(),
            "X-RateLimit-Reset": new Date(result.reset).toISOString(),
            "Retry-After": Math.ceil((result.reset - Date.now()) / 1000).toString(),
          },
        }
      );
    }
  }

  return handler(req, { params });
}

export { GET, POST };
