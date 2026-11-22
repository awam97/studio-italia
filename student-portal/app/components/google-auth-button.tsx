"use client";

import { useState } from "react";
import { getSupabaseBrowserClient } from "../../lib/supabase-browser";
import { useToast } from "./toast-provider";

export default function GoogleAuthButton({ mode }: { mode: "login" | "register" }) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);

  async function continueWithGoogle() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { showToast("Google sign-in is not configured yet.", "error"); return; }
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback` } });
    if (error) { showToast(error.message, "error"); setBusy(false); }
  }

  return <button className="google-auth-button" type="button" onClick={continueWithGoogle} disabled={busy}><span aria-hidden="true">G</span>{busy ? "Opening Google…" : mode === "login" ? "Continue with Google" : "Sign up with Google"}</button>;
}
