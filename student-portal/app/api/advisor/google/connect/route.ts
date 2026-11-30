import { NextResponse } from "next/server";
import { getAppUrl } from "../../../../../lib/email";
import { buildGoogleAuthUrl, createOAuthState, GOOGLE_STATE_COOKIE, isGoogleMeetConfigured, readAppConnectToken } from "../../../../../lib/google-calendar";
import { getLocalUser } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";

// Starts "Connect Google Calendar": sends the advisor to Google's consent screen.
// From the mobile app the request carries ?app=<one-time link token> instead of a session.
export async function GET(request: Request) {
  const appToken = new URL(request.url).searchParams.get("app");
  const fromApp = appToken !== null;
  let userId: string;
  if (fromApp) {
    const tokenUser = readAppConnectToken(appToken);
    const user = tokenUser ? await getLocalUser(tokenUser) : null;
    if (!tokenUser || user?.role !== "advisor_admin") return NextResponse.redirect(`${getAppUrl()}/google-connected?google=expired`);
    userId = tokenUser;
  } else {
    userId = (await requireSession("advisor_admin")).userId;
  }
  if (!isGoogleMeetConfigured()) return NextResponse.redirect(fromApp ? `${getAppUrl()}/google-connected?google=not-configured` : `${getAppUrl()}/advisor/appointments?google=not-configured`);
  const user = await getLocalUser(userId);
  const { state, nonce } = createOAuthState(userId, fromApp);
  const response = NextResponse.redirect(buildGoogleAuthUrl(state, user?.email));
  response.cookies.set(GOOGLE_STATE_COOKIE, nonce, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/advisor/google", maxAge: 10 * 60 });
  return response;
}
