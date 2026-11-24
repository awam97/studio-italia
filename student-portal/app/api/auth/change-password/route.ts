import { NextResponse } from "next/server";
import { PASSWORD_MIN_LENGTH, setOwnPassword, validNewPassword } from "../../../../lib/password-reset";
import { isSameOrigin } from "../../../../lib/security";
import { getAuthenticatedSession, getHomePath } from "../../../../lib/session";

// Replaces a temporary password on first sign-in. Regular password changes stay
// on the profile page, which asks for the current password.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!session.mustChangePassword) return NextResponse.json({ error: "Change your password from your profile page." }, { status: 400 });
  let body: { password?: unknown };
  try { body = (await request.json()) as { password?: unknown }; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (!validNewPassword(body.password)) return NextResponse.json({ error: `Password must contain between ${PASSWORD_MIN_LENGTH} and 200 characters` }, { status: 400 });
  const result = await setOwnPassword(session.userId, body.password);
  if ("error" in result) return NextResponse.json({ error: result.error === "SAME_PASSWORD" ? "Choose a password that is different from the temporary one." : "Account not found" }, { status: 400 });
  return NextResponse.json({ ok: true, redirectTo: getHomePath(session.role) });
}
