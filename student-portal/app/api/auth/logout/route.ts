import { NextResponse } from "next/server";
import { sessionCookie } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const response = NextResponse.json({ success: true });
  response.cookies.set(sessionCookie.name, "", { ...sessionCookie.options, maxAge: 0 });
  return response;
}
