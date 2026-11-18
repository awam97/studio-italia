import { getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import DocumentUploadForm from "./upload-form";

export default async function DocumentsPage() {
  const session = await requireSession("student");
  const overview = await getStudentOverview(session.userId);
  const documents = overview?.documents ?? [];
  const displayName = overview?.student?.name ?? "Student";
  const initials = displayName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const actionNeeded = documents.filter((document) => document.status === "REQUIRED" || document.status === "REJECTED").length;
  const approved = documents.filter((document) => document.status === "APPROVED").length;

  return (
    <main className="portal-shell">
      <aside className="portal-sidebar"><div className="portal-brand"><div className="portal-mark">S</div><div><strong>studio italia</strong><small>student portal</small></div></div><nav className="portal-nav" aria-label="Student navigation"><a href="/student">⌂ <span>Overview</span></a><a href="/student/journey">◌ <span>My journey</span></a><a className="active" href="/student/documents">▣ <span>Documents</span><em>{actionNeeded}</em></a><a href="/student/appointments">◷ <span>Appointments</span></a><a href="/student/payments">€ <span>Payments</span></a><a href="/student#messages">♧ <span>Messages</span></a></nav><p className="portal-help">Need help?<br /><a href="/student#messages">Contact your advisor →</a></p></aside>
      <section className="portal-main">
        <header className="portal-topbar"><span className="portal-crumb">Student portal <b>/</b> <strong>Documents</strong></span><div className="portal-user"><a className="notification" href="/notifications" aria-label="View notifications">♢<i /></a><span className="avatar">{initials}</span><strong>{displayName}</strong><span>⌄</span></div></header>
        <div className="portal-heading"><div><span className="portal-date">DOCUMENT CHECKLIST</span><h1>Documents</h1><p>Upload clear, current files. Your advisor will review each item.</p></div><button className="primary-button">+ Add document</button></div>
        <div className="document-filters"><button className="filter-button active">All documents</button><button className="filter-button">Action needed · {actionNeeded}</button><button className="filter-button">Approved · {approved}</button></div>
        <div className="document-layout">
          <article className="portal-card upload-card"><h2>Action needed</h2><div className="required-document"><div><strong>Proof of funds</strong><small>Bank statement · PDF · max 5 MB</small></div><span className="status-pill attention">Required</span></div><DocumentUploadForm /><div className="advisor-note"><strong>Advisor note</strong><p>Please upload a statement issued within the last 90 days.</p></div></article>
          <article className="portal-card review-card"><h2>Review status</h2>{documents.map((document) => { const action = document.status === "REQUIRED" || document.status === "REJECTED"; const label = document.status === "REQUIRED" ? "Not uploaded yet" : document.status === "PENDING_REVIEW" ? "Awaiting advisor review" : document.status === "REJECTED" ? "Needs changes" : "Approved by advisor"; return <div className="review-row" key={document.id}><div><strong>{document.name}</strong><small>{label}</small></div><span className={`status-pill ${action ? "attention" : ""}`}>{document.status === "REQUIRED" ? "Pending" : document.status.replace("_", " ")}</span></div>; })}</article>
        </div>
      </section>
    </main>
  );
}
