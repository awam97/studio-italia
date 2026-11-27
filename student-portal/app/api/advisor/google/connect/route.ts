import { NextResponse } from "next/server";
import { getAppUrl } from "../../../../../lib/email";
import { buildGoogleAuthUrl, createOAuthState, GOOGLE_STATE_COOKIE, isGoogleMeetConfigured } from "../../../../../lib/google-calendar";
import { getLocalUser } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";

// Starts "Connect Google Calendar": sends the advisor to Google's consent screen.
export async function GET() {
  const session = await requireSession("advisor_admin");
  if (!isGoogleMeetConfigured()) return NextResponse.redirect(`${getAppUrl()}/advisor/appointments?google=not-configured`);
  const user = await getLocalUser(session.userId);
  const { state, nonce } = createOAuthState(session.userId);
  const response = NextResponse.redirect(buildGoogleAuthUrl(state, user?.email));
  response.cookies.set(GOOGLE_STATE_COOKIE, nonce, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/advisor/google", maxAge: 10 * 60 });
  return response;
}
