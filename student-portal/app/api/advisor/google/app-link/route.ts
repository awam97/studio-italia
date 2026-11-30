import { NextResponse } from "next/server";
import { getAppUrl } from "../../../../../lib/email";
import { createAppConnectToken, isGoogleMeetConfigured } from "../../../../../lib/google-calendar";
import { requireSession } from "../../../../../lib/session";
import { isSameOrigin } from "../../../../../lib/security";

// The mobile app's "Connect Google account": a one-time link (valid 5 minutes) that the app opens
// in the phone's browser, because Google does not allow its sign-in inside an app's own screens.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  if (!isGoogleMeetConfigured()) return NextResponse.json({ error: "Google Meet isn't set up for this portal yet. Ask the IT admin to add the Google OAuth keys." }, { status: 503 });
  const token = createAppConnectToken(session.userId);
  return NextResponse.json({ url: `${getAppUrl()}/api/advisor/google/connect?app=${encodeURIComponent(token)}` }, { headers: { "Cache-Control": "no-store" } });
}
