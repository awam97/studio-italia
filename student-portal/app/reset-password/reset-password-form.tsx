"use client";

import { useState } from "react";
import NewPasswordForm from "../components/new-password-form";
import { useT } from "../components/i18n-provider";

export default function ResetPasswordForm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const t = useT();
  if (done) return <div className="auth-form auth-confirmation" role="status"><strong>{t("Password updated")}</strong><p>{t("You can now sign in with your new password.")}</p><a className="primary-button auth-link-button" href="/login">{t("Sign in")}</a></div>;
  return <NewPasswordForm endpoint="/api/auth/reset-password" token={token} submitLabel={t("Save new password")} onDone={() => setDone(true)} />;
}
