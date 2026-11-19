"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "../../components/toast-provider";

type ApplicationOption = { id: string; label: string };

export default function RequestDocumentForm({ applications }: { applications: ApplicationOption[] }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [applicationId, setApplicationId] = useState(applications[0]?.id ?? "");
  const [name, setName] = useState("");
  const [advisorNote, setAdvisorNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/advisor/documents", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ applicationId, name, advisorNote }) });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { showToast(body.error ?? "Could not request the document.", "error"); return; }
      showToast("Document requested. The student has been notified.");
      setName("");
      setAdvisorNote("");
      router.refresh();
    } catch {
      showToast("Could not request the document. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  if (!applications.length) return null;
  return <section className="portal-card advisor-form-card">
    <div className="card-heading"><div><span className="phase-eyebrow">DOCUMENT REQUEST</span><h2>Ask a student for a document</h2><p>The request appears in the student&apos;s checklist until they upload it.</p></div></div>
    <form className="advisor-form" onSubmit={submit}>
      <label><span>Application</span><select value={applicationId} onChange={(event) => setApplicationId(event.target.value)} disabled={busy} required>{applications.map((application) => <option value={application.id} key={application.id}>{application.label}</option>)}</select></label>
      <label><span>Document</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="e.g. Passport copy" disabled={busy} required /></label>
      <label><span>Instructions (optional)</span><input value={advisorNote} onChange={(event) => setAdvisorNote(event.target.value)} maxLength={500} placeholder="e.g. All pages, in colour" disabled={busy} /></label>
      <button className="primary-button" type="submit" disabled={busy}>{busy ? "Sending…" : "Request"}</button>
    </form>
  </section>;
}
