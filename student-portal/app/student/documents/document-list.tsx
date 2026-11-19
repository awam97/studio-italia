"use client";

import { useMemo, useState } from "react";
import EmptyStateCard from "../../components/empty-state-card";

type DocumentItem = { id: string; name: string; status: string };

export default function DocumentList({ documents }: { documents: DocumentItem[] }) {
  const [filter, setFilter] = useState<"ALL" | "ACTION" | "APPROVED">("ALL");
  const filtered = useMemo(() => documents.filter((document) => filter === "ALL" || filter === "ACTION" && ["REQUIRED", "REJECTED"].includes(document.status) || filter === "APPROVED" && document.status === "APPROVED"), [documents, filter]);
  return <div className="document-review-column"><div className="document-filters"><button className={`filter-button ${filter === "ALL" ? "active" : ""}`} onClick={() => setFilter("ALL")}>All documents</button><button className={`filter-button ${filter === "ACTION" ? "active" : ""}`} onClick={() => setFilter("ACTION")}>Action needed · {documents.filter((document) => ["REQUIRED", "REJECTED"].includes(document.status)).length}</button><button className={`filter-button ${filter === "APPROVED" ? "active" : ""}`} onClick={() => setFilter("APPROVED")}>Approved · {documents.filter((document) => document.status === "APPROVED").length}</button></div>{filtered.length ? <article className="portal-card review-card"><h2>Review status</h2>{filtered.map((document) => { const action = document.status === "REQUIRED" || document.status === "REJECTED"; const label = document.status === "REQUIRED" ? "Not uploaded yet" : document.status === "PENDING_REVIEW" ? "Awaiting advisor review" : document.status === "REJECTED" ? "Needs changes" : "Approved by advisor"; return <div className="review-row" key={document.id}><div><strong>{document.name}</strong><small>{label}</small></div><span className={`status-pill ${action ? "attention" : ""}`}>{document.status.replace("_", " ")}</span></div>; })}</article> : <EmptyStateCard compact eyebrow="REVIEW STATUS" title="No documents in this filter" description="Try another filter or upload the next document requested by your advisor." actionHref="/student/documents" actionLabel="Upload document" />}</div>;
}
