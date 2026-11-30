import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { addMeetLinksToUpcomingCalls } from "../../../../../lib/appointment-meet";
import { getAppUrl } from "../../../../../lib/email";
import { exchangeAuthorizationCode, GOOGLE_STATE_COOKIE, isGoogleMeetConfigured, readSignedState, rememberAccessToken, saveGoogleConnection } from "../../../../../lib/google-calendar";
import { getAuthenticatedSession, requireSession } from "../../../../../lib/session";

// Google sends the advisor back here after the consent screen.
// A flow started from the mobile app has no portal session in this browser: the signed state
// (bound to this browser's cookie nonce) says which advisor it is, and the advisor goes back to the app.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const nonce = (await cookies()).get(GOOGLE_STATE_COOKIE)?.value;
  const state = readSignedState(url.searchParams.get("state"), nonce);
  const fromApp = state?.app === true;
  let userId: string | null;
  if (fromApp) userId = typeof state?.userId === "string" ? state.userId : null;
  else {
    const session = state ? await getAuthenticatedSession() : await requireSession("advisor_admin");
    userId = session && session.role === "advisor_admin" && session.userId === state?.userId ? session.userId : null;
  }
  const back = (query: string) => {
    const response = NextResponse.redirect(fromApp ? `${getAppUrl()}/google-connected?${query}` : `${getAppUrl()}/advisor/appointments?${query}`);
    response.cookies.set(GOOGLE_STATE_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/advisor/google", maxAge: 0 });
    return response;
  };
  if (!isGoogleMeetConfigured()) return back("google=not-configured");
  if (!userId) return back("google=expired");
  if (url.searchParams.get("error")) return back("google=denied");
  const code = url.searchParams.get("code");
  if (!code) return back("google=failed");

  const result = await exchangeAuthorizationCode(code);
  if (!result.ok) return back(result.reason === "NO_CALENDAR_SCOPE" ? "google=scope" : "google=failed");
  await saveGoogleConnection(userId, result.email, result.refreshToken);
  rememberAccessToken(userId, result.accessToken, result.expiresIn);
  const { added } = await addMeetLinksToUpcomingCalls(userId);
  return back(`google=connected&added=${added}`);
}
