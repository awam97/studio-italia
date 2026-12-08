"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../components/toast-provider";

export default function DeleteAccountForm() {
  const router = useRouter();
  const { showToast } = useToast();
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);

  async function removeAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirmation !== "DELETE MY ACCOUNT") {
      showToast("Type DELETE MY ACCOUNT exactly to continue.", "error");
      return;
    }
    if (!window.confirm("This permanently deletes your account, applications, documents, appointments, messages, and payment records. Continue?")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/profile", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmation }) });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) { showToast(payload.error ?? "Could not delete your account.", "error"); return; }
      window.location.assign("/login?deleted=1");
    } catch {
      showToast("Could not delete your account. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return <form className="delete-account-form" onSubmit={removeAccount}>
    <div><h2>Delete account</h2><p>This permanently removes your account and all data linked to your student profile.</p></div>
    <label><span>Type DELETE MY ACCOUNT to confirm</span><input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" /></label>
    <button className="danger-button" type="submit" disabled={busy || confirmation !== "DELETE MY ACCOUNT"}>{busy ? "Deleting…" : "Delete my account"}</button>
  </form>;
}
