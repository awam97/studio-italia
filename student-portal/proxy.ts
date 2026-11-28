import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const LOCALE_HEADER = "x-studio-locale";
const LOCALE_COOKIE = "lang";

// Keeps sign-in, the portal and the API out of search results. The home page (/ and /ar) and /privacy are left
// indexable (see app/robots.ts and app/sitemap.ts).
// The Arabic home page lives at /ar: it renders the home page with the Arabic locale. Visitors who chose Arabic
// and open / are sent to /ar, so the address they share matches the language they see.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/ar" || pathname === "/ar/") {
    const headers = new Headers(request.headers);
    headers.set(LOCALE_HEADER, "ar");
    return NextResponse.rewrite(new URL(`/${request.nextUrl.search}`, request.url), { request: { headers } });
  }
  if (pathname === "/") {
    if (request.cookies.get(LOCALE_COOKIE)?.value === "ar") return NextResponse.redirect(new URL(`/ar${request.nextUrl.search}`, request.url));
    // Never let the English home page inherit a locale header sent by the browser.
    const headers = new Headers(request.headers);
    headers.delete(LOCALE_HEADER);
    return NextResponse.next({ request: { headers } });
  }

  const headers = new Headers(request.headers);
  headers.delete(LOCALE_HEADER);
  const response = NextResponse.next({ request: { headers } });
  const isApiRequest = pathname.startsWith("/api/");

  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (isApiRequest) {
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    response.headers.set("Pragma", "no-cache");
  }

  return response;
}

export const config = {
  matcher: ["/", "/ar", "/api/:path*", "/student/:path*", "/advisor/:path*", "/notifications", "/login", "/register", "/forgot-password", "/reset-password", "/change-password", "/profile", "/it-admin/:path*", "/start"],
};
