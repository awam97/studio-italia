import { isGoogleSignInConfigured } from "../../lib/google-sign-in";
import { getTranslator } from "../../lib/i18n/server";

const notices = {
  unavailable: "Google sign-in isn't set up yet. Use your email and password.",
  cancelled: "Google sign-in was cancelled.",
  expired: "That Google sign-in took too long. Please try again.",
  failed: "Google couldn't confirm your account. Please try again.",
  busy: "Too many attempts. Try again in a few minutes.",
} as const;

/** "Continue with Google": signs in an existing account, or opens a new student account. */
export default async function GoogleAuthButton({ mode, status }: { mode: "login" | "register"; status?: string }) {
  if (!isGoogleSignInConfigured()) return null;
  const t = await getTranslator();
  const notice = status && status in notices ? t(notices[status as keyof typeof notices]) : undefined;
  return <>
    <div className="auth-divider"><span>{t("or")}</span></div>
    {notice ? <p className="form-error" role="alert">{notice}</p> : null}
    <a className="google-auth-button" href={`/api/auth/google/start?mode=${mode}`}><span aria-hidden="true">G</span>{mode === "login" ? t("Continue with Google") : t("Sign up with Google")}</a>
  </>;
}
