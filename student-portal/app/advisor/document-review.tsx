"use client";

import { useState } from "react";

export default function DocumentReview({ documentId }: { documentId: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [advisorNote, setAdvisorNote] = useState("");

  async function review(status: "APPROVED" | "REJECTED") {
    setBusy(true);
    const response = await fetch(`/api/advisor/documents/${documentId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, advisorNote: advisorNote.trim() || undefined }) });
    setMessage(response.ok ? `${status === "APPROVED" ? "Approved" : "Rejected"}. Refresh to see the updated queue.` : "Could not update document.");
    setBusy(false);
  }

  return <div className="advisor-actions"><a className="text-action" href={`/api/documents/${documentId}/download`} target="_blank" rel="noreferrer">Open file</a><input className="review-note-input" maxLength={1000} placeholder="Optional note" value={advisorNote} onChange={(event) => setAdvisorNote(event.target.value)} /><button className="text-action" disabled={busy} onClick={() => review("APPROVED")}>Approve</button><button className="text-action danger" disabled={busy} onClick={() => review("REJECTED")}>Reject</button>{message ? <small>{message}</small> : null}</div>;
}
