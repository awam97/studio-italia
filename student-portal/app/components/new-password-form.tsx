"use client";

import { useState } from "react";
import { useToast } from "./toast-provider";
import { useT } from "./i18n-provider";

const MIN_LENGTH = 12;

// Shared by the reset-password and first-sign-in pages: asks for the new
// password twice and posts it to the given endpoint.
export default function NewPasswordForm({ endpoint, token, submitLabel, onDone }: { endpoint: string; token?: string; submitLabel: string; onDone: (body: { redirectTo?: string }) => void }) {
  const { showToast } = useToast();
  const t = useT();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < MIN_LENGTH) { showToast(t("Use at least {count} characters.", { count: MIN_LENGTH }), "error"); return; }
    if (password !== confirm) { showToast(t("The two passwords don't match."), "error"); return; }
    setBusy(true);
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password, ...(token ? { token } : {}) }) });
      const body = (await response.json().catch(() => ({}))) as { error?: string; redirectTo?: string };
      if (!response.ok) { showToast(body.error ? t.dynamic(body.error) : t("Could not save your password. Try again."), "error"); return; }
      onDone(body);
    } catch {
      showToast(t("Could not save your password. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <label>
        {t("New password")}
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={MIN_LENGTH} maxLength={200} autoComplete="new-password" required />
      </label>
      <label>
        {t("Repeat new password")}
        <input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} minLength={MIN_LENGTH} maxLength={200} autoComplete="new-password" required />
      </label>
      <small className="auth-hint">{t("At least {count} characters.", { count: MIN_LENGTH })}</small>
      <button className="primary-button" type="submit" disabled={busy}>{busy ? t("Saving…") : submitLabel}</button>
    </form>
  );
}
