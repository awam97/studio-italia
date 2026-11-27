"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../../../components/toast-provider";
import { useT } from "../../../components/i18n-provider";

export default function AdvisorProfileForm({ advisorId, initial }: { advisorId: string; initial: { name: string; email: string; city: string; phone: string } }) {
  const router = useRouter();
  const { showToast } = useToast();
  const t = useT();
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch(`/api/it-admin/advisors/${advisorId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { showToast(body.error ? t.dynamic(body.error) : t("Could not update advisor profile."), "error"); return; }
      showToast(t("Advisor profile updated."));
      router.refresh();
    } catch {
      showToast(t("Could not update advisor profile. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  }
  return <form className="portal-card admin-profile-form" onSubmit={save}>
    <h2>{t("Advisor profile")}</h2>
    <div className="form-grid">
      <label>{t("Name")}<input required value={form.name} disabled={busy} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
      <label>{t("Email")}<input required type="email" value={form.email} disabled={busy} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
      <label>{t("City")}<input value={form.city} disabled={busy} onChange={(event) => setForm({ ...form, city: event.target.value })} /></label>
      <label>{t("Phone")}<input type="tel" value={form.phone} disabled={busy} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
    </div>
    <div className="form-actions"><button className="primary-button" type="submit" disabled={busy || !dirty}>{busy ? t("Saving…") : t("Update profile")}</button></div>
  </form>;
}
