"use client";

import { useState } from "react";
import { useToast } from "../../components/toast-provider";
import Icon from "../../components/portal-icon";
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
  const [replacing, setReplacing] = useState(false);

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
      setReplacing(false);
      showToast("Email settings saved.");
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

  const securityLabel = SECURITY_OPTIONS.find((option) => option.value === settings.security)?.label.split(" ")[0] ?? settings.security;
  return <div className="smtp-settings">
    <section className={`portal-card smtp-status${settings.configured ? " is-configured" : ""}`}>
      <div className="smtp-status-main">
        <span className={`today-icon ${settings.configured ? "tone-green" : "tone-orange"}`}><Icon name={settings.configured ? "check" : "mail"} size={18} /></span>
        <p><strong>{settings.configured ? "Email is configured" : "Email is not configured"}</strong><small>{settings.configured ? `${settings.host} · port ${settings.port} · ${securityLabel} · used for notifications and password reset links` : "Notifications and password reset links are not emailed until you add a server below."}</small></p>
        <span className={`chip ${settings.configured ? "chip-green" : "chip-orange"}`}>{settings.configured ? "Configured" : "Not configured"}</span>
      </div>
      <div className="smtp-test">
        <label><span>Send a test email to</span><input type="email" value={testTo} onChange={(event) => setTestTo(event.target.value)} placeholder="you@example.com" /></label>
        <button className="secondary-button" type="button" onClick={sendTest} disabled={testing || !settings.configured || !testTo}>{testing ? "Sending…" : "Send test email"}</button>
      </div>
    </section>
    <form className="portal-card smtp-form" onSubmit={save}>
      <fieldset className="settings-section"><legend><strong>Server</strong><small>Where the portal sends email from.</small></legend>
        <div className="form-grid">
          <label>SMTP host<input type="text" value={form.host} onChange={(event) => update("host", event.target.value)} placeholder="smtp.example.com" required /></label>
          <label>Port<input type="number" min={1} max={65535} value={form.port} onChange={(event) => update("port", event.target.value)} required /></label>
        </div>
        <div className="settings-field"><span>Security</span><div className="segmented" role="radiogroup" aria-label="Security">{SECURITY_OPTIONS.map((option) => <button type="button" role="radio" aria-checked={form.security === option.value} className={form.security === option.value ? "active" : ""} key={option.value} onClick={() => changeSecurity(option.value)} title={option.label}>{option.value === "starttls" ? "STARTTLS" : option.value === "tls" ? "SSL/TLS" : "None"}</button>)}</div></div>
      </fieldset>
      <fieldset className="settings-section"><legend><strong>Sign-in</strong><small>The password is stored encrypted.</small></legend>
        <div className="form-grid">
          <label>Username<input type="text" value={form.username} onChange={(event) => update("username", event.target.value)} autoComplete="off" placeholder="Leave empty if the server needs no login" /></label>
          {settings.hasPassword && !replacing ? <div className="settings-field"><span>Password</span><div className="password-saved">{clearPassword ? <span className="chip chip-red">Will be removed</span> : <span className="chip chip-green">Saved</span>}<button className="text-action" type="button" onClick={() => { setReplacing(true); setClearPassword(false); }}>Replace</button><button className="text-action danger" type="button" onClick={() => { setClearPassword((value) => !value); update("password", ""); }}>{clearPassword ? "Keep" : "Remove"}</button></div></div>
            : <label>Password<input type="password" value={form.password} onChange={(event) => { update("password", event.target.value); if (event.target.value) setClearPassword(false); }} autoComplete="new-password" />{settings.hasPassword ? <small className="field-hint">Leave empty to keep the saved password.</small> : null}</label>}
        </div>
      </fieldset>
      <fieldset className="settings-section"><legend><strong>Sender</strong><small>What students and advisors see in their inbox.</small></legend>
        <div className="form-grid">
          <label>Sender name<input type="text" value={form.fromName} onChange={(event) => update("fromName", event.target.value)} placeholder="Studio Italia" /></label>
          <label>Sender email<input type="email" value={form.fromEmail} onChange={(event) => update("fromEmail", event.target.value)} placeholder="no-reply@yourdomain.com" required /></label>
        </div>
      </fieldset>
      <fieldset className="settings-section"><legend><strong>Notifications</strong><small>Emails sent for portal events.</small></legend>
        <label className="switch-row"><input type="checkbox" role="switch" checked={form.notificationEmails} onChange={(event) => update("notificationEmails", event.target.checked)} /><span className="switch" aria-hidden="true" />Email students and advisors when they get a portal notification</label>
      </fieldset>
      <div className="form-actions"><button className="primary-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save email settings"}</button></div>
    </form>
  </div>;
}
