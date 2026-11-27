import { NextResponse } from "next/server";
import { getAppUrl } from "../../../../../lib/email";
import { createSignedState } from "../../../../../lib/google-calendar";
import { buildSignInUrl, GOOGLE_SIGN_IN_COOKIE, isGoogleSignInConfigured } from "../../../../../lib/google-sign-in";

// "Continue with Google" on the login and register pages starts here.
export async function GET(request: Request) {
  const mode = new URL(request.url).searchParams.get("mode") === "register" ? "register" : "login";
  if (!isGoogleSignInConfigured()) return NextResponse.redirect(`${getAppUrl()}/${mode}?google=unavailable`);
  const { state, nonce } = createSignedState({ purpose: "sign-in", mode });
  const response = NextResponse.redirect(buildSignInUrl(state));
  response.cookies.set(GOOGLE_SIGN_IN_COOKIE, nonce, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/auth/google", maxAge: 10 * 60 });
  return response;
}
