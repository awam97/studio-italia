import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { getLocalUser, getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import DocumentUploadForm from "./upload-form";
import DocumentList from "./document-list";

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [overview, profile] = await Promise.all([getStudentOverview(session.userId, applicationId), getLocalUser(session.userId)]);
  const documents = overview?.documents ?? [];
  const name = overview?.student?.name ?? profile?.name ?? "Student";
  const actionNeeded = documents.filter((document) => document.status === "REQUIRED" || document.status === "REJECTED").length;
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Documents" counts={{ Documents: actionNeeded }} applications={overview?.applications} applicationId={overview?.application?.id}><div className="portal-heading"><div><span className="portal-date">DOCUMENT CHECKLIST</span><h1>{overview?.application?.title ?? "Documents"}</h1><p>Upload clear, current files. Your advisor will review each item.</p></div><span className="status-pill">{documents.length} total</span></div>{overview?.application ? <div className="document-layout"><article id="upload" className="portal-card upload-card"><h2>Upload a document</h2><p className="upload-intro">Share a clear PDF, JPG, or PNG requested by your advisor.</p><DocumentUploadForm applicationId={overview.application.id} requests={documents.filter((document) => document.status === "REQUIRED").map((document) => ({ id: document.id, name: document.name }))} /></article><DocumentList documents={documents.map((document) => ({ id: document.id, name: document.name, status: document.status, advisorNote: document.advisorNote ?? undefined, canDelete: document.uploadedById === session.userId && (document.status === "PENDING_REVIEW" || document.status === "REJECTED") }))} /></div> : <EmptyStateCard eyebrow="DOCUMENT CHECKLIST" title="You have no application yet" description="Start an application first, then upload the documents your advisor asks for." actionHref="/student/applications/new" actionLabel="Start an application" />}</PortalLayout>;
}
