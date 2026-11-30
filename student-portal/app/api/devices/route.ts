import { NextResponse } from "next/server";
import { removePushDevice, savePushDevice } from "../../../lib/push";
import { requireSession } from "../../../lib/session";
import { isSameOrigin } from "../../../lib/security";

// The mobile app registers the phone it runs on for push notifications after sign-in ({ token, platform }) and
// removes it before signing out ({ token, remove: true }).
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession();
  let body: { token?: unknown; platform?: unknown; remove?: unknown };
  try { body = (await request.json()) as typeof body; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (typeof body.token !== "string" || body.token.length < 20 || body.token.length > 4096 || /\s/.test(body.token)) return NextResponse.json({ error: "Invalid device token" }, { status: 400 });
  if (body.remove === true) {
    await removePushDevice(body.token, session.userId);
    return NextResponse.json({ ok: true });
  }
  if (body.platform !== "android" && body.platform !== "ios") return NextResponse.json({ error: "Invalid platform" }, { status: 400 });
  await savePushDevice({ userId: session.userId, token: body.token, platform: body.platform });
  return NextResponse.json({ ok: true }, { status: 201 });
}
