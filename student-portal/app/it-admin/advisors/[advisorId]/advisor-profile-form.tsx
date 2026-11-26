"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../../../components/toast-provider";

export default function AdvisorProfileForm({ advisorId, initial }: { advisorId: string; initial: { name: string; email: string; city: string; phone: string } }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch(`/api/it-admin/advisors/${advisorId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { showToast(body.error ?? "Could not update advisor profile.", "error"); return; }
      showToast("Advisor profile updated.");
      router.refresh();
    } catch {
      showToast("Could not update advisor profile. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }
  return <form className="portal-card admin-profile-form" onSubmit={save}>
    <h2>Advisor profile</h2>
    <div className="form-grid">
      <label>Name<input required value={form.name} disabled={busy} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
      <label>Email<input required type="email" value={form.email} disabled={busy} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
      <label>City<input value={form.city} disabled={busy} onChange={(event) => setForm({ ...form, city: event.target.value })} /></label>
      <label>Phone<input type="tel" value={form.phone} disabled={busy} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
    </div>
    <div className="form-actions"><button className="primary-button" type="submit" disabled={busy || !dirty}>{busy ? "Saving…" : "Update profile"}</button></div>
  </form>;
}
