"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Profile = { name: string; email: string; dateOfBirth?: string; city?: string; phone?: string };

export default function ProfileDetailsForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [form, setForm] = useState({ name: profile.name, dateOfBirth: profile.dateOfBirth ?? "", city: profile.city ?? "", phone: profile.phone ?? "", currentPassword: "", newPassword: "", confirmPassword: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setMessage("");
    setError("");
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) { setError(payload.error ?? "Could not update your profile."); return; }
      setMessage("Profile updated successfully.");
      setForm((current) => ({ ...current, currentPassword: "", newPassword: "", confirmPassword: "" }));
      router.refresh();
    } catch {
      setError("Could not update your profile. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="profile-settings-form" onSubmit={save}>
    <div className="profile-form-grid">
      <label><span>Name</span><input value={form.name} onChange={(event) => update("name", event.target.value)} maxLength={120} required /></label>
      <label><span>Email</span><input value={profile.email} readOnly aria-describedby="profile-email-note" /><small id="profile-email-note">Email is managed by the agency.</small></label>
      <label><span>Date of birth</span><input type="date" value={form.dateOfBirth} onChange={(event) => update("dateOfBirth", event.target.value)} min="1900-01-01" max={new Date().toISOString().slice(0, 10)} /></label>
      <label><span>City</span><input value={form.city} onChange={(event) => update("city", event.target.value)} maxLength={120} placeholder="Your city" /></label>
      <label><span>Phone</span><input type="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} maxLength={30} placeholder="+39 …" /></label>
    </div>
    <fieldset className="profile-password-section">
      <legend>Password change</legend>
      <p>Leave these fields empty if you do not want to change your password.</p>
      <div className="profile-form-grid">
        <label><span>Current password</span><input type="password" value={form.currentPassword} onChange={(event) => update("currentPassword", event.target.value)} autoComplete="current-password" /></label>
        <label><span>New password</span><input type="password" value={form.newPassword} onChange={(event) => update("newPassword", event.target.value)} minLength={12} maxLength={200} autoComplete="new-password" /></label>
        <label><span>Confirm new password</span><input type="password" value={form.confirmPassword} onChange={(event) => update("confirmPassword", event.target.value)} minLength={12} maxLength={200} autoComplete="new-password" /></label>
      </div>
    </fieldset>
    <div className="profile-form-actions"><button className="primary-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button>{message ? <small className="profile-form-feedback" role="status">{message}</small> : null}{error ? <small className="profile-form-feedback error" role="alert">{error}</small> : null}</div>
  </form>;
}
