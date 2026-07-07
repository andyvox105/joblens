import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth";

const PROTECTED_PREFIXES = ["/scrape", "/cv", "/matches"];

// Optimistic cookie-presence check only — per Next's Proxy guidance, avoid DB
// lookups here. Real session validity (expiry, DB lookup) is re-verified by
// getSessionUser() inside every API route and server component.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
  if (!isProtected) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/scrape/:path*", "/cv/:path*", "/matches/:path*"],
};
