import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { addMeetLinksToUpcomingCalls } from "../../../../../lib/appointment-meet";
import { getAppUrl } from "../../../../../lib/email";
import { exchangeAuthorizationCode, GOOGLE_STATE_COOKIE, isGoogleMeetConfigured, rememberAccessToken, saveGoogleConnection, verifyOAuthState } from "../../../../../lib/google-calendar";
import { requireSession } from "../../../../../lib/session";

// Google sends the advisor back here after the consent screen.
export async function GET(request: Request) {
  const session = await requireSession("advisor_admin");
  const url = new URL(request.url);
  const back = (query: string) => {
    const response = NextResponse.redirect(`${getAppUrl()}/advisor/appointments?${query}`);
    response.cookies.set(GOOGLE_STATE_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/advisor/google", maxAge: 0 });
    return response;
  };
  if (!isGoogleMeetConfigured()) return back("google=not-configured");
  const nonce = (await cookies()).get(GOOGLE_STATE_COOKIE)?.value;
  if (!verifyOAuthState(url.searchParams.get("state"), nonce, session.userId)) return back("google=expired");
  if (url.searchParams.get("error")) return back("google=denied");
  const code = url.searchParams.get("code");
  if (!code) return back("google=failed");

  const result = await exchangeAuthorizationCode(code);
  if (!result.ok) return back(result.reason === "NO_CALENDAR_SCOPE" ? "google=scope" : "google=failed");
  await saveGoogleConnection(session.userId, result.email, result.refreshToken);
  rememberAccessToken(session.userId, result.accessToken, result.expiresIn);
  const { added } = await addMeetLinksToUpcomingCalls(session.userId);
  return back(`google=connected&added=${added}`);
}
