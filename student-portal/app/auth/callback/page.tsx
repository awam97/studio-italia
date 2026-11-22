"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "../../../lib/supabase-browser";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    async function finish() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) { setError("Google sign-in is not configured."); return; }
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !data.session) { if (active) setError(sessionError?.message ?? "Google sign-in could not be completed."); return; }
      const response = await fetch("/api/auth/google", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessToken: data.session.access_token }) });
      const result = await response.json().catch(() => ({})) as { redirect?: string; error?: string };
      if (!response.ok) { if (active) setError(result.error ?? "Google sign-in could not be completed."); return; }
      router.replace(result.redirect ?? "/student");
    }
    void finish();
    return () => { active = false; };
  }, [router]);
  return <main className="auth-page"><section className="auth-card"><div className="auth-brand" aria-hidden="true" /><div className="auth-content"><span className="eyebrow">Student portal</span><h1>Signing you in</h1><p>{error || "Completing secure Google authentication…"}</p>{error ? <a className="secondary-button" href="/login">Return to sign in</a> : null}</div></section></main>;
}
