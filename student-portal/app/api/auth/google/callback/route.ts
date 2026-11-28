import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAppUrl } from "../../../../../lib/email";
import { readSignedState } from "../../../../../lib/google-calendar";
import { exchangeSignInCode, findOrCreateGoogleUser, GOOGLE_SIGN_IN_COOKIE, isGoogleSignInConfigured } from "../../../../../lib/google-sign-in";
import { getClientKey, isLoginRateLimited } from "../../../../../lib/security";
import { createSession, getHomePath, sessionCookie } from "../../../../../lib/session";
import { rememberRequestLocale } from "../../../../../lib/user-locale";

// Google sends people back here after "Continue with Google".
export async function GET(request: Request) {
  const url = new URL(request.url);
  const state = readSignedState(url.searchParams.get("state"), (await cookies()).get(GOOGLE_SIGN_IN_COOKIE)?.value);
  const mode = state?.mode === "register" ? "register" : "login";
  const finish = (path: string, session?: { userId: string; role: "student" | "advisor_admin" | "it_admin" }) => {
    const response = NextResponse.redirect(`${getAppUrl()}${path}`);
    response.cookies.set(GOOGLE_SIGN_IN_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/auth/google", maxAge: 0 });
    if (session) response.cookies.set(sessionCookie.name, createSession(session.userId, session.role), sessionCookie.options);
    return response;
  };
  if (!isGoogleSignInConfigured()) return finish(`/${mode}?google=unavailable`);
  if (!state || state.purpose !== "sign-in") return finish(`/${mode}?google=expired`);
  if (url.searchParams.get("error")) return finish(`/${mode}?google=cancelled`);
  const code = url.searchParams.get("code");
  if (!code) return finish(`/${mode}?google=failed`);
  if (isLoginRateLimited(getClientKey(request))) return finish(`/${mode}?google=busy`);

  const profile = await exchangeSignInCode(code);
  if (!profile) return finish(`/${mode}?google=failed`);
  const user = await findOrCreateGoogleUser(profile);
  await rememberRequestLocale(user.id);
  return finish(getHomePath(user.role), { userId: user.id, role: user.role });
}
