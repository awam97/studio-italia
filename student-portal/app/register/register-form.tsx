"use client";

import { useState } from "react";
import { useToast } from "../components/toast-provider";
import PasswordInput from "../components/password-input";
import Icon from "../components/portal-icon";
import { useT } from "../components/i18n-provider";

export default function RegisterForm() {
  const { showToast } = useToast();
  const t = useT();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 12) { showToast(t("Use a password with at least 12 characters."), "error"); return; }
    if (password !== confirmPassword) { showToast(t("The passwords do not match."), "error"); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, password, confirmPassword }) });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { showToast(body.error ?? t("Could not create your account."), "error"); return; }
      window.location.href = "/student";
    } catch {
      showToast(t("Unable to create your account right now. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <label>{t("Full name")}<input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={120} required /></label>
      <label>{t("Email")}<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="you@example.com" required /></label>
      <label>{t("Password")}<PasswordInput value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={12} placeholder={t("At least 12 characters")} required /></label>
      <label>{t("Confirm password")}<PasswordInput value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={12} required /></label>
      <ul className="password-rules" aria-live="polite">
        <li className={password.length >= 12 ? "met" : ""}><Icon name="check" size={14} />{t("At least 12 characters")}</li>
        <li className={password && password === confirmPassword ? "met" : ""}><Icon name="check" size={14} />{t("Passwords match")}</li>
      </ul>
      <button className="primary-button" type="submit" disabled={busy}>{busy ? t("Creating account…") : t("Create account")}</button>
    </form>
  );
}
