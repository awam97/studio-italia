"use client";

import { useState } from "react";
import { useToast } from "../components/toast-provider";

export default function LoginForm() {
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      if (!response.ok) {
        const message = response.status === 429 ? "Too many attempts. Please wait and try again." : "Email or password is incorrect.";
        showToast(message, "error");
        return;
      }
      const { user } = (await response.json()) as { user: { role: string } };
      window.location.href = user.role === "student" ? "/student" : user.role === "it_admin" ? "/it-admin" : "/advisor";
    } catch {
      const message = "Unable to sign in right now. Check your connection and try again.";
      showToast(message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <label>
        Email
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          required
        />
      </label>
      <label>
        Password
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="••••••••"
          required
        />
      </label>
      <button className="primary-button" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
