"use client";

import { useState } from "react";
import { useToast } from "../components/toast-provider";

export default function ForgotPasswordForm() {
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { showToast(body.error ?? "Could not send the reset link. Try again.", "error"); return; }
      setSentTo(email);
    } catch {
      showToast("Could not send the reset link. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) return <div className="auth-form auth-confirmation" role="status"><strong>Check your inbox</strong><p>If an account uses <b>{sentTo}</b>, we&apos;ve sent it a reset link. The link expires in 1 hour. Check your spam folder if it doesn&apos;t arrive in a few minutes.</p></div>;

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <label>
        Email
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required />
      </label>
      <button className="primary-button" type="submit" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
    </form>
  );
}
