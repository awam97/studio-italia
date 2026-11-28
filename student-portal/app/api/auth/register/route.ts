import { NextResponse } from "next/server";
import { createStudentAccount } from "../../../../lib/local-repository";
import { parseNewAccount } from "../../../../lib/account-validation";
import { createSession, sessionCookie } from "../../../../lib/session";
import { rememberRequestLocale } from "../../../../lib/user-locale";
import { getClientKey, isLoginRateLimited, isSameOrigin } from "../../../../lib/security";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const account = parseNewAccount(body, { requirePassword: true });
  if ("error" in account) return NextResponse.json({ error: account.error }, { status: 400 });
  if (body.password !== body.confirmPassword) return NextResponse.json({ error: "Password and confirmation do not match" }, { status: 400 });
  if (isLoginRateLimited(getClientKey(request))) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  const result = await createStudentAccount(account);
  if ("error" in result) return NextResponse.json({ error: "An account with this email already exists. Sign in instead." }, { status: 409 });
  await rememberRequestLocale(result.user.id);
  const response = NextResponse.json({ user: { id: result.user.id, name: result.user.name, role: "student" } }, { status: 201 });
  response.cookies.set(sessionCookie.name, createSession(result.user.id, "student"), sessionCookie.options);
  return response;
}
