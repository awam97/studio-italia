"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "../components/toast-provider";
import Icon from "../components/portal-icon";

export default function DocumentReview({ documentId }: { documentId: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [advisorNote, setAdvisorNote] = useState("");

  async function review(status: "APPROVED" | "REJECTED") {
    if (status === "REJECTED" && !advisorNote.trim()) { showToast("Add a note so the student knows what to change.", "info"); return; }
    setBusy(true);
    try {
      const response = await fetch(`/api/advisor/documents/${documentId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, advisorNote: advisorNote.trim() || undefined }) });
      showToast(response.ok ? `${status === "APPROVED" ? "Document approved" : "Changes requested"}.` : "Could not update document.", response.ok ? "success" : "error");
      if (response.ok) router.refresh();
    } catch {
      showToast("Could not update document. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return <div className="review-actions">
    <a className="secondary-button" href={`/api/documents/${documentId}/download`} target="_blank" rel="noreferrer"><Icon name="eye" size={16} />Open file</a>
    <input className="review-note-input" type="text" aria-label="Note for the student" maxLength={1000} placeholder="Note for the student (needed to reject)" value={advisorNote} onChange={(event) => setAdvisorNote(event.target.value)} />
    <button className="danger-button" type="button" disabled={busy} onClick={() => review("REJECTED")}>Reject</button>
    <button className="primary-button" type="button" disabled={busy} onClick={() => review("APPROVED")}><Icon name="check" size={16} />Approve</button>
  </div>;
}
