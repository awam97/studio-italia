import { getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function DocumentsPage() {
  const session = await requireSession("student");
  const overview = await getStudentOverview(session.userId);
  const documents = overview?.documents ?? [];

  return (
    <main className="portal-shell">
      <aside className="portal-sidebar"><div className="portal-brand"><div className="portal-mark">S</div><div><strong>studio italia</strong><small>student portal</small></div></div><nav className="portal-nav" aria-label="Student navigation"><a href="/student">⌂ <span>Overview</span></a><a href="/student/journey">◌ <span>My journey</span></a><a className="active" href="/student/documents">▣ <span>Documents</span><em>2</em></a><a href="/student/appointments">◷ <span>Appointments</span></a><a href="/student/payments">€ <span>Payments</span></a><a href="/student#messages">♧ <span>Messages</span></a></nav><p className="portal-help">Need help?<br /><a href="/student#messages">Contact your advisor →</a></p></aside>
      <section className="portal-main">
        <header className="portal-topbar"><span className="portal-crumb">Student portal <b>/</b> <strong>Documents</strong></span><div className="portal-user"><span className="notification">♢<i /></span><span className="avatar">AM</span><strong>Amina M.</strong><span>⌄</span></div></header>
        <div className="portal-heading"><div><span className="portal-date">DOCUMENT CHECKLIST</span><h1>Documents</h1><p>Upload clear, current files. Your advisor will review each item.</p></div><button className="primary-button">+ Add document</button></div>
        <div className="document-filters"><button className="filter-button active">All documents</button><button className="filter-button">Action needed · 1</button><button className="filter-button">Approved · 2</button></div>
        <div className="document-layout">
          <article className="portal-card upload-card"><h2>Action needed</h2><div className="required-document"><div><strong>Proof of funds</strong><small>Bank statement · PDF · max 10 MB</small></div><span className="status-pill attention">Required</span></div><form className="dropzone" action="/api/student/documents/upload" method="post" encType="multipart/form-data"><span className="dropzone-icon">↑</span><h3>Drop your file here</h3><p>or choose a file from your device · PDF, JPG, PNG</p><input className="document-file-input" type="file" name="file" accept="application/pdf,image/jpeg,image/png" required /><button className="secondary-button" type="submit">Upload file</button></form><div className="advisor-note"><strong>Advisor note</strong><p>Please upload a statement issued within the last 90 days.</p></div></article>
          <article className="portal-card review-card"><h2>Review status</h2>{documents.map((document) => <div className="review-row" key={document.id}><div><strong>{document.name}</strong><small>{document.status === "REQUIRED" ? "Not uploaded yet" : "Reviewed 12 Nov"}</small></div><span className={`status-pill ${document.status === "REQUIRED" ? "attention" : ""}`}>{document.status === "REQUIRED" ? "Pending" : document.status}</span></div>)}</article>
        </div>
      </section>
    </main>
  );
}
