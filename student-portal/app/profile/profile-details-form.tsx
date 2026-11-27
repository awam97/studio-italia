"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../components/toast-provider";
import PasswordInput from "../components/password-input";
import { Tabs } from "../components/compact-ui";
import Icon from "../components/portal-icon";

type Profile = { name: string; email: string; dateOfBirth?: string; city?: string; phone?: string };

export default function ProfileDetailsForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: profile.name, dateOfBirth: profile.dateOfBirth ?? "", city: profile.city ?? "", phone: profile.phone ?? "" });
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [busy, setBusy] = useState<"details" | "password" | null>(null);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function send(kind: "details" | "password") {
    setBusy(kind);
    try {
      const body = kind === "details" ? form : { ...form, ...passwords };
      const response = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { showToast(payload.error ?? (kind === "details" ? "Could not update your profile." : "Could not change your password."), "error"); return; }
      showToast(kind === "details" ? "Details saved." : "Password updated.");
      if (kind === "password") setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      router.refresh();
    } catch {
      showToast("Could not save. Check your connection and try again.", "error");
    } finally {
      setBusy(null);
    }
  }

  const passwordReady = passwords.currentPassword && passwords.newPassword.length >= 12 && passwords.newPassword === passwords.confirmPassword;

  const detailsForm = <form className="profile-block" onSubmit={(event) => { event.preventDefault(); void send("details"); }}>
      <div className="form-grid">
        <label>Full name<input type="text" value={form.name} onChange={(event) => update("name", event.target.value)} maxLength={120} required /></label>
        <label>Email<input type="email" value={profile.email} readOnly disabled title="Managed by the agency" /></label>
        <label>Date of birth<input type="date" value={form.dateOfBirth} onChange={(event) => update("dateOfBirth", event.target.value)} min="1900-01-01" max={new Date().toISOString().slice(0, 10)} /></label>
        <label>City<input type="text" value={form.city} onChange={(event) => update("city", event.target.value)} maxLength={120} placeholder="Your city" /></label>
        <label>Phone<input type="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} maxLength={30} placeholder="+39 …" /></label>
      </div>
      <div className="form-actions"><button className="primary-button" type="submit" disabled={busy !== null}>{busy === "details" ? "Saving…" : "Save details"}</button></div>
    </form>;
  const passwordForm = <form className="profile-block" onSubmit={(event) => { event.preventDefault(); void send("password"); }}>
      <div className="form-grid">
        <label>Current password<PasswordInput value={passwords.currentPassword} onChange={(event) => setPasswords((current) => ({ ...current, currentPassword: event.target.value }))} autoComplete="current-password" required /></label>
        <span className="form-grid-spacer" aria-hidden="true" />
        <label>New password<PasswordInput value={passwords.newPassword} onChange={(event) => setPasswords((current) => ({ ...current, newPassword: event.target.value }))} minLength={12} maxLength={200} autoComplete="new-password" required /></label>
        <label>Confirm new password<PasswordInput value={passwords.confirmPassword} onChange={(event) => setPasswords((current) => ({ ...current, confirmPassword: event.target.value }))} minLength={12} maxLength={200} autoComplete="new-password" required /></label>
      </div>
      <ul className="password-rules" aria-live="polite">
        <li className={passwords.newPassword.length >= 12 ? "met" : ""}><Icon name="check" size={14} />At least 12 characters</li>
        <li className={passwords.newPassword && passwords.newPassword === passwords.confirmPassword ? "met" : ""}><Icon name="check" size={14} />Passwords match</li>
      </ul>
      <div className="form-actions"><button className="primary-button" type="submit" disabled={busy !== null || !passwordReady}>{busy === "password" ? "Updating…" : "Update password"}</button></div>
    </form>;

  return <section className="portal-card profile-settings-form profile-tabs-card">
    <Tabs label="Profile settings" tabs={[{ id: "details", label: "Personal details", content: detailsForm }, { id: "password", label: "Password", content: passwordForm }]} />
  </section>;
}
