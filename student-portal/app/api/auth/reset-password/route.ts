import { NextResponse } from "next/server";
import { PASSWORD_MIN_LENGTH, resetPasswordWithToken, validNewPassword } from "../../../../lib/password-reset";
import { getClientKey, isRateLimited, isSameOrigin } from "../../../../lib/security";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  let body: { token?: unknown; password?: unknown };
  try { body = (await request.json()) as { token?: unknown; password?: unknown }; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (isRateLimited("reset-password", getClientKey(request), 20)) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  if (typeof body.token !== "string" || body.token.length < 20 || body.token.length > 200) return NextResponse.json({ error: "This reset link is invalid or has expired." }, { status: 400 });
  if (!validNewPassword(body.password)) return NextResponse.json({ error: `Password must contain between ${PASSWORD_MIN_LENGTH} and 200 characters` }, { status: 400 });
  const result = await resetPasswordWithToken(body.token, body.password);
  if ("error" in result) return NextResponse.json({ error: "This reset link is invalid or has expired." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
