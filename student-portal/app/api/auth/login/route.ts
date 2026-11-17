import { NextResponse } from "next/server";
import { authenticate } from "../../../../lib/auth";
import { createSession, sessionCookie } from "../../../../lib/session";

export async function POST(request: Request) {
  const body = (await request.json()) as { email?: string; password?: string };
  const user = authenticate(body.email ?? "", body.password ?? "");
  if (!user) return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });

  const response = NextResponse.json({ user: { id: user.id, name: user.name, role: user.role } });
  response.cookies.set(sessionCookie.name, createSession(user.id, user.role), sessionCookie.options);
  return response;
}
