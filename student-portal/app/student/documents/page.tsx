import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import DocumentUploadForm from "./upload-form";
import DocumentList from "./document-list";

export default async function DocumentsPage() {
  const session = await requireSession("student");
  const overview = await getStudentOverview(session.userId);
  const documents = overview?.documents ?? [];
  const name = overview?.student?.name ?? "Student";
  const actionNeeded = documents.filter((document) => document.status === "REQUIRED" || document.status === "REJECTED").length;
  const configuredMaxBytes = Number(process.env.DOCUMENT_MAX_BYTES);
  const maxUploadMegabytes = Math.max(1, Math.floor((Number.isFinite(configuredMaxBytes) && configuredMaxBytes > 0 ? configuredMaxBytes : 5 * 1024 * 1024) / (1024 * 1024)));
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Documents" counts={{ Documents: actionNeeded }}><div className="portal-heading"><div><span className="portal-date">DOCUMENT CHECKLIST</span><h1>Documents</h1><p>Upload clear, current files. Your advisor will review each item.</p></div><span className="status-pill">{documents.length} total</span></div>{overview?.application ? <div className="document-layout"><article id="upload" className="portal-card upload-card"><h2>Action needed</h2><div className="required-document"><div><strong>Proof of funds</strong><small>Bank statement · PDF · max {maxUploadMegabytes} MB</small></div><span className="status-pill attention">Required</span></div><DocumentUploadForm /><div className="advisor-note"><strong>Advisor note</strong><p>Please upload a statement issued within the last 90 days.</p></div></article><DocumentList documents={documents.map((document) => ({ id: document.id, name: document.name, status: document.status }))} /></div> : <EmptyStateCard eyebrow="DOCUMENT CHECKLIST" title="Your application is not ready yet" description="Your advisor will create the application before documents can be uploaded." actionHref="/student/messages" actionLabel="Message advisor" />}</PortalLayout>;
}
