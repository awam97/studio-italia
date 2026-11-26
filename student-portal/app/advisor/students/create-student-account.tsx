"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useToast } from "../../components/toast-provider";
import Icon from "../../components/portal-icon";

export default function CreateStudentAccount({ autoOpen = false }: { autoOpen?: boolean }) {
  const router = useRouter();
  const { showToast } = useToast();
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
      if (!response.ok || !body.student || !body.temporaryPassword) { showToast(body.error ?? "Could not create the student account.", "error"); return; }
      setCreated({ name: body.student.name, email: body.student.email, temporaryPassword: body.temporaryPassword });
      showToast("Student account created.");
    } catch {
      showToast("Could not create the student account. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button className="primary-button" type="button" onClick={open}><Icon name="plus" size={16} /><span>New student</span></button>
    <dialog ref={dialogRef} className="portal-side-dialog" aria-labelledby="create-student-title" onClose={handleClosed} onCancel={(event) => { if (busy) event.preventDefault(); }} onClick={(event) => { if (event.target === dialogRef.current) close(); }}>
      <div className="side-panel-inner">
        <div className="side-panel-header"><div><span className="eyebrow">New student</span><h2 id="create-student-title">{created ? "Account created" : "Create a student account"}</h2></div><button className="icon-button" type="button" onClick={close} aria-label="Close" disabled={busy}><Icon name="close" /></button></div><div className="side-panel-body">
        {created ? <>
          <p className="portal-modal-copy">Share these sign-in details with {created.name}. The temporary password is shown only once; they can change it from their profile.</p>
          <dl className="portal-modal-credentials"><div><dt>Email</dt><dd>{created.email}</dd></div><div><dt>Temporary password</dt><dd><code>{created.temporaryPassword}</code></dd></div></dl>
          <div className="portal-modal-actions"><button className="secondary-button" type="button" onClick={() => { void navigator.clipboard?.writeText(`${created.email}\n${created.temporaryPassword}`).then(() => showToast("Sign-in details copied.")).catch(() => undefined); }}><Icon name="copy" size={16} />Copy details</button><button className="primary-button" type="button" onClick={close}>Done</button></div>
        </> : <form className="portal-modal-form" onSubmit={submit}>
          <p className="portal-modal-copy">The student is assigned to you and signs in with a temporary password.</p>
          <label><span>Full name</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} disabled={busy} required autoFocus /></label>
          <label><span>Email</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} required /></label>
          <div className="portal-modal-actions"><button className="secondary-button" type="button" onClick={close} disabled={busy}>Cancel</button><button className="primary-button" type="submit" disabled={busy}>{busy ? "Creating…" : "Create account"}</button></div>
        </form>}
      </div></div>
    </dialog>
  </>;
}
