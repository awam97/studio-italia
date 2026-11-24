import { NextResponse } from "next/server";
import { getAppUrl, renderEmail, sendEmail } from "../../../../lib/email";
import { createPasswordResetToken } from "../../../../lib/password-reset";
import { getClientKey, isRateLimited, isSameOrigin, validEmail } from "../../../../lib/security";

// Always answers the same way, so the form cannot be used to find out which
// emails have an account.
const genericResponse = { ok: true, message: "If an account uses this email, a reset link is on its way." };

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  let body: { email?: unknown };
  try { body = (await request.json()) as { email?: unknown }; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (!validEmail(body.email)) return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  const email = body.email.trim().toLowerCase();
  if (isRateLimited("forgot-password-ip", getClientKey(request), 10) || isRateLimited("forgot-password-email", email, 3)) {
    return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }
  const reset = await createPasswordResetToken(email);
  if (reset) {
    const url = `${getAppUrl(request)}/reset-password?token=${encodeURIComponent(reset.token)}`;
    const { text, html } = renderEmail({
      heading: "Reset your password",
      paragraphs: [`Hi ${reset.name.split(" ")[0] || reset.name},`, "We received a request to reset the password for your Studio Italia account. The link below works once and expires in 1 hour.", "If you didn't ask for this, you can ignore this email and your password stays the same."],
      action: { label: "Choose a new password", url },
    });
    const result = await sendEmail({ to: reset.email, subject: "Reset your Studio Italia password", text, html });
    // Without SMTP in local development, print the link so the flow can be tested.
    if (!result.sent && process.env.NODE_ENV !== "production") console.info(`[email] Password reset link for ${reset.email}: ${url}`);
  }
  return NextResponse.json(genericResponse);
}
