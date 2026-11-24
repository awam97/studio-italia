"use client";

import { useState } from "react";
import { useToast } from "../../components/toast-provider";
import type { PublicSmtpSettings, SmtpSecurity } from "../../../lib/portal-settings";

const SECURITY_OPTIONS: Array<{ value: SmtpSecurity; label: string; port: number }> = [
  { value: "starttls", label: "STARTTLS (usually port 587)", port: 587 },
  { value: "tls", label: "SSL/TLS (usually port 465)", port: 465 },
  { value: "none", label: "None (not recommended)", port: 25 },
];

export default function SmtpSettingsForm({ initial, adminEmail }: { initial: PublicSmtpSettings; adminEmail: string }) {
  const { showToast } = useToast();
  const [settings, setSettings] = useState(initial);
  const [form, setForm] = useState({ host: initial.host, port: String(initial.port), security: initial.security, username: initial.username, password: "", fromName: initial.fromName, fromEmail: initial.fromEmail, notificationEmails: initial.notificationEmails });
  const [clearPassword, setClearPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testTo, setTestTo] = useState(adminEmail);
  const [testing, setTesting] = useState(false);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) { setForm((current) => ({ ...current, [key]: value })); }

  function changeSecurity(value: SmtpSecurity) {
    const previousDefault = SECURITY_OPTIONS.find((option) => option.value === form.security)?.port;
    const nextDefault = SECURITY_OPTIONS.find((option) => option.value === value)?.port;
    setForm((current) => ({ ...current, security: value, port: !current.port || Number(current.port) === previousDefault ? String(nextDefault) : current.port }));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/it-admin/settings/smtp", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, port: Number(form.port), clearPassword }) });
      const body = (await response.json().catch(() => ({}))) as { smtp?: PublicSmtpSettings; error?: string };
      if (!response.ok || !body.smtp) { showToast(body.error ?? "Could not save the SMTP settings.", "error"); return; }
      setSettings(body.smtp);
      setForm((current) => ({ ...current, password: "" }));
      setClearPassword(false);
      showToast("SMTP settings saved.");
    } catch {
      showToast("Could not save the SMTP settings. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setTesting(true);
    try {
      const response = await fetch("/api/it-admin/settings/smtp/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to: testTo }) });
      const body = (await response.json().catch(() => ({}))) as { to?: string; error?: string };
      if (!response.ok) { showToast(body.error ?? "The test email could not be sent.", "error"); return; }
      showToast(`Test email sent to ${body.to}.`);
    } catch {
      showToast("The test email could not be sent. Check your connection and try again.", "error");
    } finally {
      setTesting(false);
    }
  }

  return <section className="portal-card admin-settings-card smtp-settings-card">
    <div className="card-heading"><div><span className="phase-eyebrow">OUTGOING EMAIL</span><h2>SMTP server</h2><p>Used for notification emails and password reset links.</p></div><span className={settings.configured ? "status-pill" : "status-pill attention"}>{settings.configured ? "Configured" : "Not configured"}</span></div>
    <form onSubmit={save}>
      <div className="admin-form-grid">
        <label>SMTP host<input value={form.host} onChange={(event) => update("host", event.target.value)} placeholder="smtp.example.com" required /></label>
        <label>Security<select value={form.security} onChange={(event) => changeSecurity(event.target.value as SmtpSecurity)}>{SECURITY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label>Port<input type="number" min={1} max={65535} value={form.port} onChange={(event) => update("port", event.target.value)} required /></label>
        <label>Username<input value={form.username} onChange={(event) => update("username", event.target.value)} autoComplete="off" placeholder="Leave empty if the server needs no login" /></label>
        <label>Password<input type="password" value={form.password} onChange={(event) => { update("password", event.target.value); if (event.target.value) setClearPassword(false); }} autoComplete="new-password" placeholder={settings.hasPassword ? "••••••••" : ""} /><span className="smtp-field-hint">{settings.hasPassword ? "A password is saved. Leave empty to keep it." : "No password saved."}</span></label>
        <label>Sender name<input value={form.fromName} onChange={(event) => update("fromName", event.target.value)} placeholder="Studio Italia" /></label>
        <label>Sender email<input type="email" value={form.fromEmail} onChange={(event) => update("fromEmail", event.target.value)} placeholder="no-reply@yourdomain.com" required /></label>
      </div>
      <label className="smtp-checkbox"><input type="checkbox" checked={form.notificationEmails} onChange={(event) => update("notificationEmails", event.target.checked)} />Email students and advisors when they get a portal notification</label>
      {settings.hasPassword ? <label className="smtp-checkbox"><input type="checkbox" checked={clearPassword} onChange={(event) => { setClearPassword(event.target.checked); if (event.target.checked) update("password", ""); }} />Remove the saved password</label> : null}
      <div className="smtp-actions"><button className="primary-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save SMTP settings"}</button></div>
    </form>
    <div className="smtp-test">
      <label>Send a test email to<input type="email" value={testTo} onChange={(event) => setTestTo(event.target.value)} placeholder="you@example.com" /></label>
      <button className="secondary-button" type="button" onClick={sendTest} disabled={testing || !settings.configured}>{testing ? "Sending…" : "Send test email"}</button>
    </div>
  </section>;
}
