import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const isApiRequest = request.nextUrl.pathname.startsWith("/api/");

  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (isApiRequest) {
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    response.headers.set("Pragma", "no-cache");
  }

  return response;
}

export const config = {
  matcher: ["/api/:path*", "/student/:path*", "/advisor/:path*", "/notifications", "/login", "/register", "/forgot-password", "/reset-password", "/change-password", "/it-admin/:path*"],
};
