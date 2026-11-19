"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "../../components/toast-provider";

type PendingStudent = { id: string; name: string; email: string };

export default function CreateStudentAccount({ pendingStudents }: { pendingStudents: PendingStudent[] }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ name: string; email: string; temporaryPassword: string } | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setCreated(null);
    try {
      const response = await fetch("/api/advisor/student-accounts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email }) });
      const body = (await response.json().catch(() => ({}))) as { error?: string; student?: { name: string; email: string }; temporaryPassword?: string };
      if (!response.ok || !body.student || !body.temporaryPassword) { showToast(body.error ?? "Could not create the student account.", "error"); return; }
      setCreated({ name: body.student.name, email: body.student.email, temporaryPassword: body.temporaryPassword });
      showToast("Student account created.");
      setName("");
      setEmail("");
      router.refresh();
    } catch {
      showToast("Could not create the student account. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return <section className="portal-card advisor-form-card">
    <div className="card-heading"><div><span className="phase-eyebrow">NEW STUDENT</span><h2>Create a student account</h2><p>The student is assigned to you and signs in with a temporary password they can change from their profile.</p></div></div>
    <form className="advisor-form" onSubmit={submit}>
      <label><span>Full name</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} disabled={busy} required /></label>
      <label><span>Email</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} required /></label>
      <span />
      <button className="primary-button" type="submit" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
    </form>
    {created ? <p className="advisor-form-result" role="status">Share these details with {created.name}: <strong>{created.email}</strong> · temporary password <code>{created.temporaryPassword}</code>. It is shown only once.</p> : null}
    {pendingStudents.length ? <div className="advisor-pending-list"><h3>Waiting to start an application</h3>{pendingStudents.map((student) => <div className="review-row" key={student.id}><div><strong>{student.name}</strong><small>{student.email}</small></div><span className="status-pill">No application yet</span></div>)}</div> : null}
  </section>;
}
