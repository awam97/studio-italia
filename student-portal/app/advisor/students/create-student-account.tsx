"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useToast } from "../../components/toast-provider";
import Icon from "../../components/portal-icon";
import { useT } from "../../components/i18n-provider";

export default function CreateStudentAccount({ autoOpen = false }: { autoOpen?: boolean }) {
  const router = useRouter();
  const { showToast } = useToast();
  const t = useT();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ name: string; email: string; temporaryPassword: string } | null>(null);

  useEffect(() => {
    if (autoOpen && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [autoOpen]);

  function open() {
    setCreated(null);
    dialogRef.current?.showModal();
  }

  function close() {
    if (busy) return;
    dialogRef.current?.close();
  }

  function handleClosed() {
    setName("");
    setEmail("");
    if (created) router.refresh();
    setCreated(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/advisor/student-accounts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email }) });
      const body = (await response.json().catch(() => ({}))) as { error?: string; student?: { name: string; email: string }; temporaryPassword?: string };
      if (!response.ok || !body.student || !body.temporaryPassword) { showToast(body.error ? t.dynamic(body.error) : t("Could not create the student account."), "error"); return; }
      setCreated({ name: body.student.name, email: body.student.email, temporaryPassword: body.temporaryPassword });
      showToast(t("Student account created."));
    } catch {
      showToast(t("Could not create the student account. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button className="primary-button" type="button" onClick={open}><Icon name="plus" size={16} /><span>{t("New student")}</span></button>
    <dialog ref={dialogRef} className="portal-side-dialog" aria-labelledby="create-student-title" onClose={handleClosed} onCancel={(event) => { if (busy) event.preventDefault(); }} onClick={(event) => { if (event.target === dialogRef.current) close(); }}>
      <div className="side-panel-inner">
        <div className="side-panel-header"><div><span className="eyebrow">{t("New student")}</span><h2 id="create-student-title">{created ? t("Account created") : t("Create a student account")}</h2></div><button className="icon-button" type="button" onClick={close} aria-label={t("Close")} disabled={busy}><Icon name="close" /></button></div><div className="side-panel-body">
        {created ? <>
          <p className="portal-modal-copy">{t("Share these sign-in details with {name}. The temporary password is shown only once; they can change it from their profile.", { name: created.name })}</p>
          <dl className="portal-modal-credentials"><div><dt>{t("Email")}</dt><dd dir="ltr">{created.email}</dd></div><div><dt>{t("Temporary password")}</dt><dd><code>{created.temporaryPassword}</code></dd></div></dl>
          <div className="portal-modal-actions"><button className="secondary-button" type="button" onClick={() => { void navigator.clipboard?.writeText(`${created.email}\n${created.temporaryPassword}`).then(() => showToast(t("Sign-in details copied."))).catch(() => undefined); }}><Icon name="copy" size={16} />{t("Copy details")}</button><button className="primary-button" type="button" onClick={close}>{t("Done")}</button></div>
        </> : <form className="portal-modal-form" onSubmit={submit}>
          <p className="portal-modal-copy">{t("The student is assigned to you and signs in with a temporary password.")}</p>
          <label><span>{t("Full name")}</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} disabled={busy} required autoFocus /></label>
          <label><span>{t("Email")}</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} required /></label>
          <div className="portal-modal-actions"><button className="secondary-button" type="button" onClick={close} disabled={busy}>{t("Cancel")}</button><button className="primary-button" type="submit" disabled={busy}>{busy ? t("Creating…") : t("Create account")}</button></div>
        </form>}
      </div></div>
    </dialog>
  </>;
}
