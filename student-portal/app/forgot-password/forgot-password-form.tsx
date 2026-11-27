"use client";

import { useState } from "react";
import { useToast } from "../components/toast-provider";
import { useT } from "../components/i18n-provider";

export default function ForgotPasswordForm() {
  const { showToast } = useToast();
  const t = useT();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { showToast(body.error ?? t("Could not send the reset link. Try again."), "error"); return; }
      setSentTo(email);
    } catch {
      showToast(t("Could not send the reset link. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) return <div className="auth-form auth-confirmation" role="status"><strong>{t("Check your inbox")}</strong><p>{t("If an account uses {email}, we've sent it a reset link. The link expires in 1 hour. Check your spam folder if it doesn't arrive in a few minutes.", { email: "\u2068" + sentTo + "\u2069" })}</p></div>;

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <label>
        {t("Email")}
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required />
      </label>
      <button className="primary-button" type="submit" disabled={busy}>{busy ? t("Sending…") : t("Send reset link")}</button>
    </form>
  );
}
