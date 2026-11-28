import { NextResponse } from "next/server";
import { isLocale } from "../../../../lib/i18n/config";
import { isSameOrigin } from "../../../../lib/security";
import { getSession } from "../../../../lib/session";
import { saveUserLocale } from "../../../../lib/user-locale";

// Called by the language switch, so a signed-in person's emails follow the language they picked.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  let body: { locale?: unknown };
  try { body = (await request.json()) as { locale?: unknown }; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (!isLocale(body.locale)) return NextResponse.json({ error: "Unknown language" }, { status: 400 });
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: true, saved: false });
  await saveUserLocale(session.userId, body.locale);
  return NextResponse.json({ ok: true, saved: true });
}
