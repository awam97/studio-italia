"use client";

import { useState } from "react";
import { useToast } from "../components/toast-provider";

export default function DocumentReview({ documentId }: { documentId: string }) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [advisorNote, setAdvisorNote] = useState("");

  async function review(status: "APPROVED" | "REJECTED") {
    setBusy(true);
    try {
      const response = await fetch(`/api/advisor/documents/${documentId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, advisorNote: advisorNote.trim() || undefined }) });
      showToast(response.ok ? `${status === "APPROVED" ? "Document approved" : "Document rejected"}.` : "Could not update document.", response.ok ? "success" : "error");
    } catch {
      showToast("Could not update document. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return <div className="advisor-actions"><a className="text-action" href={`/api/documents/${documentId}/download`} target="_blank" rel="noreferrer">Open file</a><input className="review-note-input" maxLength={1000} placeholder="Optional note" value={advisorNote} onChange={(event) => setAdvisorNote(event.target.value)} /><button className="text-action" disabled={busy} onClick={() => review("APPROVED")}>Approve</button><button className="text-action danger" disabled={busy} onClick={() => review("REJECTED")}>Reject</button></div>;
}
