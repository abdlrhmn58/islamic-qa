/**
 * Next.js Edge Middleware
 *
 * Order:
 *   1. next-intl locale routing (all non-API routes)
 *   2. CORS / origin check   (API routes only)
 *   3. Supabase auth: extract userId, forward as x-user-id (API routes only)
 */
import createMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";

const APP_URL       = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const IS_PROD       = process.env.NODE_ENV === "production";
const SUPABASE_URL  = process.env.NEXT_PUBLIC_SUPABASE_URL  ?? "";
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

const intlMiddleware = createMiddleware(routing);

function buildCorsHeaders(origin: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin":  origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Admin-Key",
    "Access-Control-Max-Age":       "86400",
  };
}

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // ── Locale routing (everything except /api/*) ──────────────────────────────
  if (!pathname.startsWith("/api/")) {
    return intlMiddleware(request);
  }

  // ── API: Preflight ─────────────────────────────────────────────────────────
  const origin = request.headers.get("origin") ?? "";

  if (request.method === "OPTIONS") {
    if (!origin) return new NextResponse(null, { status: 204 });
    if (IS_PROD && origin !== APP_URL) return new NextResponse(null, { status: 403 });
    return new NextResponse(null, {
      status: 204,
      headers: buildCorsHeaders(IS_PROD ? APP_URL : origin),
    });
  }

  // ── API: Origin guard ──────────────────────────────────────────────────────
  if (IS_PROD && origin && origin !== APP_URL) {
    return NextResponse.json({ error: "Forbidden: cross-origin request rejected" }, { status: 403 });
  }

  // ── API: Supabase auth ─────────────────────────────────────────────────────
  // Get the user first, then build request headers so x-user-id is present
  // when NextResponse.next() snapshots them. Route handlers read it via
  // req.headers.get("x-user-id") — setting it on response headers won't work.
  const requestHeaders = new Headers(request.headers);

  if (SUPABASE_URL && SUPABASE_ANON) {
    try {
      const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON, {
        cookies: {
          getAll() { return request.cookies.getAll(); },
          setAll() { /* middleware only needs to read the session, not persist refreshes */ },
        },
      });
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.id) requestHeaders.set("x-user-id", user.id);
    } catch {
      // non-fatal — continue as guest
    }
  }

  // Create response AFTER requestHeaders is fully populated.
  const response = NextResponse.next({ request: { headers: requestHeaders } });

  // ── API: CORS headers ──────────────────────────────────────────────────────
  if (origin) {
    const allowed = IS_PROD ? APP_URL : origin;
    Object.entries(buildCorsHeaders(allowed)).forEach(([k, v]) => response.headers.set(k, v));
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.png$).*)"],
};
