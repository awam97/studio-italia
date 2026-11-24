import { NextResponse } from "next/server";
import { getSmtpSettings, saveSmtpSettings, toPublicSmtpSettings, type SmtpSecurity } from "../../../../../lib/portal-settings";
import { isSameOrigin, validEmail } from "../../../../../lib/security";
import { requireSession } from "../../../../../lib/session";

export async function GET() {
  await requireSession("it_admin");
  return NextResponse.json({ smtp: toPublicSmtpSettings(await getSmtpSettings()) }, { headers: { "Cache-Control": "no-store" } });
}

function parseSmtpInput(body: Record<string, unknown>) {
  const host = typeof body.host === "string" ? body.host.trim() : "";
  const port = Number(body.port);
  const security = body.security === "tls" || body.security === "starttls" || body.security === "none" ? body.security as SmtpSecurity : null;
  const username = typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const fromName = typeof body.fromName === "string" ? body.fromName.trim() : "";
  const fromEmail = typeof body.fromEmail === "string" ? body.fromEmail.trim() : "";
  if (!host || host.length > 255 || !/^[a-zA-Z0-9.-]+$/.test(host)) return { error: "Enter a valid SMTP host, such as smtp.example.com" };
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { error: "Port must be a number between 1 and 65535" };
  if (!security) return { error: "Choose a security option" };
  if (username.length > 255 || password.length > 500) return { error: "Username or password is too long" };
  if (fromName.length > 120 || /[\r\n]/.test(fromName)) return { error: "Sender name is not valid" };
  if (!validEmail(fromEmail)) return { error: "Enter a valid sender email address" };
  return { host, port, security, username, password, fromName, fromEmail, notificationEmails: body.notificationEmails !== false, clearPassword: body.clearPassword === true };
}

export async function PUT(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  await requireSession("it_admin");
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const input = parseSmtpInput(body);
  if ("error" in input) return NextResponse.json({ error: input.error }, { status: 400 });
  const saved = await saveSmtpSettings(input);
  return NextResponse.json({ smtp: toPublicSmtpSettings(saved) }, { headers: { "Cache-Control": "no-store" } });
}
