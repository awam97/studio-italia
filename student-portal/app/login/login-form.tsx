"use client";

import { useState } from "react";
import { useToast } from "../components/toast-provider";
import PasswordInput from "../components/password-input";
import { useT } from "../components/i18n-provider";

export default function LoginForm() {
  const { showToast } = useToast();
  const t = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, remember }) });
      if (!response.ok) {
        const message = response.status === 429 ? t("Too many attempts. Please wait and try again.") : t("Email or password is incorrect.");
        showToast(message, "error");
        return;
      }
      const { user } = (await response.json()) as { user: { role: string } };
      window.location.href = user.role === "student" ? "/student" : user.role === "it_admin" ? "/it-admin" : "/advisor";
    } catch {
      const message = t("Unable to sign in right now. Check your connection and try again.");
      showToast(message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <label>
        {t("Email")}
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="you@example.com" required />
      </label>
      <div className="auth-field">
        <div className="auth-field-label"><label htmlFor="login-password">{t("Password")}</label><a href="/forgot-password">{t("Forgot password?")}</a></div>
        <PasswordInput id="login-password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
      </div>
      <label className="auth-remember"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />{t("Keep me signed in")}</label>
      <button className="primary-button" type="submit" disabled={busy}>{busy ? t("Signing in…") : t("Sign in")}</button>
    </form>
  );
}
