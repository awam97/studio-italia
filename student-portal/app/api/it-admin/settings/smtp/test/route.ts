import { NextResponse } from "next/server";
import { renderEmail, sendEmail } from "../../../../../../lib/email";
import { getLocalUser } from "../../../../../../lib/local-repository";
import { getSmtpSettings } from "../../../../../../lib/portal-settings";
import { isRateLimited, isSameOrigin, validEmail } from "../../../../../../lib/security";
import { requireSession } from "../../../../../../lib/session";
import { getTranslator } from "../../../../../../lib/i18n/server";

// Sends a test email with the saved SMTP settings, to the address typed in the
// form or else to the signed-in IT admin.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("it_admin");
  if (isRateLimited("smtp-test", session.userId, 10)) return NextResponse.json({ error: "Too many test emails. Try again later." }, { status: 429 });
  let body: { to?: unknown } = {};
  try { body = (await request.json()) as { to?: unknown }; } catch { /* empty body is fine */ }
  const to = validEmail(body.to) ? body.to.trim() : (await getLocalUser(session.userId))?.email;
  if (!to || !validEmail(to)) return NextResponse.json({ error: "Enter an email address to send the test to." }, { status: 400 });
  const t = await getTranslator();
  const { text, html } = renderEmail({ locale: t.locale, heading: t("SMTP is working"), paragraphs: [t("This test email was sent from the Studio Italia portal settings."), t("Notification and password reset emails will be delivered with these settings.")] });
  const result = await sendEmail({ to, subject: t("Studio Italia SMTP test"), text, html }, await getSmtpSettings());
  if (result.sent) return NextResponse.json({ ok: true, to });
  if (result.reason === "NOT_CONFIGURED") return NextResponse.json({ error: "Save the SMTP host, port and sender email first." }, { status: 400 });
  return NextResponse.json({ error: `The mail server refused the message: ${result.detail ?? "unknown error"}` }, { status: 502 });
}
