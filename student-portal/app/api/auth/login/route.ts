import { NextResponse } from "next/server";
import { authenticate } from "../../../../lib/auth";
import { createSession, sessionCookie } from "../../../../lib/session";
import { rememberRequestLocale } from "../../../../lib/user-locale";
import { getClientKey, isLoginRateLimited, isSameOrigin, validEmail } from "../../../../lib/security";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  let body: { email?: string; password?: string; remember?: boolean };
  try { body = (await request.json()) as { email?: string; password?: string; remember?: boolean }; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (!validEmail(body.email) || typeof body.password !== "string" || body.password.length < 8 || body.password.length > 200) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }
  if (isLoginRateLimited(getClientKey(request))) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  const user = await authenticate(body.email ?? "", body.password ?? "");
  if (!user) return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });

  await rememberRequestLocale(user.id);
  const response = NextResponse.json({ user: { id: user.id, name: user.name, role: user.role } });
  const remember = body.remember === true;
  response.cookies.set(sessionCookie.name, createSession(user.id, user.role, remember), remember ? sessionCookie.rememberedOptions : sessionCookie.options);
  return response;
}
