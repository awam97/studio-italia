"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import EmptyStateCard from "../../components/empty-state-card";
import { useToast } from "../../components/toast-provider";

type DocumentItem = { id: string; name: string; status: string; advisorNote?: string; canDelete: boolean };
type Filter = "ALL" | "ACTION" | "APPROVED";

export default function DocumentList({ documents }: { documents: DocumentItem[] }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const remaining = useMemo(() => documents.filter((document) => !deletedIds.includes(document.id)), [documents, deletedIds]);
  const filtered = remaining.filter((document) => filter === "ALL" || filter === "ACTION" && ["REQUIRED", "REJECTED"].includes(document.status) || filter === "APPROVED" && document.status === "APPROVED");

  async function removeDocument(document: DocumentItem) {
    if (!window.confirm(`Delete ${document.name}? This cannot be undone.`)) return;
    setDeletingId(document.id);
    try {
      const response = await fetch(`/api/student/documents/${encodeURIComponent(document.id)}`, { method: "DELETE" });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        showToast(body.error ?? "Could not delete the document.", "error");
        router.refresh();
        return;
      }
      setDeletedIds((current) => [...current, document.id]);
      showToast("Document deleted.");
      router.refresh();
    } catch {
      showToast("Could not delete the document. Check your connection and try again.", "error");
    } finally {
      setDeletingId(null);
    }
  }

  return <div className="document-review-column">
    <div className="document-filters">
      <button type="button" className={`filter-button ${filter === "ALL" ? "active" : ""}`} onClick={() => setFilter("ALL")}>All documents</button>
      <button type="button" className={`filter-button ${filter === "ACTION" ? "active" : ""}`} onClick={() => setFilter("ACTION")}>Action needed · {remaining.filter((document) => ["REQUIRED", "REJECTED"].includes(document.status)).length}</button>
      <button type="button" className={`filter-button ${filter === "APPROVED" ? "active" : ""}`} onClick={() => setFilter("APPROVED")}>Approved · {remaining.filter((document) => document.status === "APPROVED").length}</button>
    </div>
    {filtered.length ? <article className="portal-card review-card">
      <h2>Review status</h2>
      {filtered.map((document) => {
        const action = document.status === "REQUIRED" || document.status === "REJECTED";
        const label = document.status === "REQUIRED" ? `Requested by your advisor${document.advisorNote ? ` · ${document.advisorNote}` : ""}` : document.status === "PENDING_REVIEW" ? "Awaiting advisor review" : document.status === "REJECTED" ? "Needs changes" : "Approved by advisor";
        return <div className="review-row" key={document.id}>
          <div className="review-row-copy"><strong>{document.name}</strong><small>{label}</small></div>
          <div className="review-row-actions"><span className={`status-pill ${action ? "attention" : ""}`}>{document.status.replace("_", " ")}</span>{document.canDelete ? <button className="document-delete-button" type="button" disabled={deletingId !== null} onClick={() => removeDocument(document)} aria-label={`Delete ${document.name}`}>{deletingId === document.id ? "Deleting…" : "Delete"}</button> : null}</div>
        </div>;
      })}
    </article> : <EmptyStateCard compact eyebrow="REVIEW STATUS" title="No documents in this filter" description="Try another filter or upload the next document requested by your advisor." actionHref="/student/documents" actionLabel="Upload document" />}
  </div>;
}
