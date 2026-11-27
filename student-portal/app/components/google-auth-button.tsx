import { isGoogleSignInConfigured } from "../../lib/google-sign-in";

const notices: Record<string, string> = {
  unavailable: "Google sign-in isn't set up yet. Use your email and password.",
  cancelled: "Google sign-in was cancelled.",
  expired: "That Google sign-in took too long. Please try again.",
  failed: "Google couldn't confirm your account. Please try again.",
  busy: "Too many attempts. Try again in a few minutes.",
};

/** "Continue with Google": signs in an existing account, or opens a new student account. */
export default function GoogleAuthButton({ mode, status }: { mode: "login" | "register"; status?: string }) {
  if (!isGoogleSignInConfigured()) return null;
  const notice = status ? notices[status] : undefined;
  return <>
    <div className="auth-divider"><span>or</span></div>
    {notice ? <p className="form-error" role="alert">{notice}</p> : null}
    <a className="google-auth-button" href={`/api/auth/google/start?mode=${mode}`}><span aria-hidden="true">G</span>{mode === "login" ? "Continue with Google" : "Sign up with Google"}</a>
  </>;
}
