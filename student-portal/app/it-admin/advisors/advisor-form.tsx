"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../../components/toast-provider";
import Icon from "../../components/portal-icon";
import { useT } from "../../components/i18n-provider";

export default function AdvisorForm() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const { showToast } = useToast();
  const t = useT();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  function open() { dialogRef.current?.showModal(); }
  function close() { if (!busy) dialogRef.current?.close(); }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/it-admin/advisors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { showToast(body.error ? t.dynamic(body.error) : t("Could not create advisor account."), "error"); return; }
      showToast(t("Advisor account created."));
      setForm({ name: "", email: "", password: "" });
      dialogRef.current?.close();
      router.refresh();
    } catch {
      showToast(t("Could not create advisor account. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  }
  return <>
    <button className="primary-button" type="button" onClick={open}><Icon name="plus" size={16} />{t("Add advisor")}</button>
    <dialog ref={dialogRef} className="portal-side-dialog" aria-labelledby="add-advisor-title" onCancel={(event) => { if (busy) event.preventDefault(); }} onClick={(event) => { if (event.target === dialogRef.current) close(); }}>
      <div className="side-panel-inner">
        <div className="side-panel-header"><div><span className="eyebrow">{t("New advisor")}</span><h2 id="add-advisor-title">{t("Add advisor")}</h2></div><button className="icon-button" type="button" onClick={close} aria-label={t("Close")} disabled={busy}><Icon name="close" /></button></div>
        <div className="side-panel-body">
          <form className="portal-modal-form" onSubmit={submit}>
            <p className="portal-modal-copy">{t("The advisor signs in with this email and password.")}</p>
            <label><span>{t("Name")}</span><input required maxLength={120} value={form.name} disabled={busy} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
            <label><span>{t("Email")}</span><input required type="email" value={form.email} disabled={busy} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
            <label><span>{t("Password")}</span><input required minLength={12} type="password" autoComplete="new-password" value={form.password} disabled={busy} onChange={(event) => setForm({ ...form, password: event.target.value })} /><small className="field-hint">{t("At least 12 characters.")}</small></label>
            <div className="portal-modal-actions"><button className="secondary-button" type="button" onClick={close} disabled={busy}>{t("Cancel")}</button><button className="primary-button" type="submit" disabled={busy}>{busy ? t("Creating…") : t("Create advisor account")}</button></div>
          </form>
        </div>
      </div>
    </dialog>
  </>;
}
