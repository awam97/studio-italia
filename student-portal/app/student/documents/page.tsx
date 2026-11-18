import PortalLayout from "../../components/portal-layout";
import { getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import DocumentUploadForm from "./upload-form";

export default async function DocumentsPage() {
  const session = await requireSession("student");
  const overview = await getStudentOverview(session.userId);
  const documents = overview?.documents ?? [];
  const name = overview?.student?.name ?? "Student";
  const actionNeeded = documents.filter((document) => document.status === "REQUIRED" || document.status === "REJECTED").length;
  const approved = documents.filter((document) => document.status === "APPROVED").length;
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Documents" counts={{ Documents: actionNeeded }}><div className="portal-heading"><div><span className="portal-date">DOCUMENT CHECKLIST</span><h1>Documents</h1><p>Upload clear, current files. Your advisor will review each item.</p></div><a className="primary-button" href="#upload">+ Add document</a></div><div className="document-filters"><span className="filter-button active">All documents</span><span className="filter-button">Action needed · {actionNeeded}</span><span className="filter-button">Approved · {approved}</span></div><div className="document-layout"><article id="upload" className="portal-card upload-card"><h2>Action needed</h2><div className="required-document"><div><strong>Proof of funds</strong><small>Bank statement · PDF · max 5 MB</small></div><span className="status-pill attention">Required</span></div><DocumentUploadForm /><div className="advisor-note"><strong>Advisor note</strong><p>Please upload a statement issued within the last 90 days.</p></div></article><article className="portal-card review-card"><h2>Review status</h2>{documents.length ? documents.map((document) => { const action = document.status === "REQUIRED" || document.status === "REJECTED"; const label = document.status === "REQUIRED" ? "Not uploaded yet" : document.status === "PENDING_REVIEW" ? "Awaiting advisor review" : document.status === "REJECTED" ? "Needs changes" : "Approved by advisor"; return <div className="review-row" key={document.id}><div><strong>{document.name}</strong><small>{label}</small></div><span className={`status-pill ${action ? "attention" : ""}`}>{document.status.replace("_", " ")}</span></div>; }) : <p className="empty-state">No documents uploaded yet.</p>}</article></div></PortalLayout>;
}
