"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../components/toast-provider";
import PasswordInput from "../components/password-input";
import { Tabs } from "../components/compact-ui";
import Icon from "../components/portal-icon";
import { useT } from "../components/i18n-provider";

type Profile = { name: string; email: string; dateOfBirth?: string; city?: string; phone?: string };

export default function ProfileDetailsForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const { showToast } = useToast();
  const t = useT();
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
      if (!response.ok) { showToast(payload.error ?? (kind === "details" ? t("Could not update your profile.") : t("Could not change your password.")), "error"); return; }
      showToast(kind === "details" ? t("Details saved.") : t("Password updated."));
      if (kind === "password") setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      router.refresh();
    } catch {
      showToast(t("Could not save. Check your connection and try again."), "error");
    } finally {
      setBusy(null);
    }
  }

  const passwordReady = passwords.currentPassword && passwords.newPassword.length >= 12 && passwords.newPassword === passwords.confirmPassword;

  const detailsForm = <form className="profile-block" onSubmit={(event) => { event.preventDefault(); void send("details"); }}>
      <div className="form-grid">
        <label>{t("Full name")}<input type="text" value={form.name} onChange={(event) => update("name", event.target.value)} maxLength={120} required /></label>
        <label>{t("Email")}<input type="email" value={profile.email} readOnly disabled title={t("Managed by the agency")} /></label>
        <label>{t("Date of birth")}<input type="date" value={form.dateOfBirth} onChange={(event) => update("dateOfBirth", event.target.value)} min="1900-01-01" max={new Date().toISOString().slice(0, 10)} /></label>
        <label>{t("City")}<input type="text" value={form.city} onChange={(event) => update("city", event.target.value)} maxLength={120} placeholder={t("Your city")} /></label>
        <label>{t("Phone")}<input type="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} maxLength={30} placeholder="+39 …" /></label>
      </div>
      <div className="form-actions"><button className="primary-button" type="submit" disabled={busy !== null}>{busy === "details" ? t("Saving…") : t("Save details")}</button></div>
    </form>;
  const passwordForm = <form className="profile-block" onSubmit={(event) => { event.preventDefault(); void send("password"); }}>
      <div className="form-grid">
        <label>{t("Current password")}<PasswordInput value={passwords.currentPassword} onChange={(event) => setPasswords((current) => ({ ...current, currentPassword: event.target.value }))} autoComplete="current-password" required /></label>
        <span className="form-grid-spacer" aria-hidden="true" />
        <label>{t("New password")}<PasswordInput value={passwords.newPassword} onChange={(event) => setPasswords((current) => ({ ...current, newPassword: event.target.value }))} minLength={12} maxLength={200} autoComplete="new-password" required /></label>
        <label>{t("Confirm new password")}<PasswordInput value={passwords.confirmPassword} onChange={(event) => setPasswords((current) => ({ ...current, confirmPassword: event.target.value }))} minLength={12} maxLength={200} autoComplete="new-password" required /></label>
      </div>
      <ul className="password-rules" aria-live="polite">
        <li className={passwords.newPassword.length >= 12 ? "met" : ""}><Icon name="check" size={14} />{t("At least 12 characters")}</li>
        <li className={passwords.newPassword && passwords.newPassword === passwords.confirmPassword ? "met" : ""}><Icon name="check" size={14} />{t("Passwords match")}</li>
      </ul>
      <div className="form-actions"><button className="primary-button" type="submit" disabled={busy !== null || !passwordReady}>{busy === "password" ? t("Updating…") : t("Update password")}</button></div>
    </form>;

  return <section className="portal-card profile-settings-form profile-tabs-card">
    <Tabs label={t("Profile settings")} tabs={[{ id: "details", label: t("Personal details"), content: detailsForm }, { id: "password", label: t("Password"), content: passwordForm }]} />
  </section>;
}
