import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { getLocalUser, getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import { initialsOf } from "../../../lib/phase-display";
import DocumentList from "./document-list";

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [overview, profile] = await Promise.all([getStudentOverview(session.userId, applicationId), getLocalUser(session.userId)]);
  const documents = overview?.documents ?? [];
  const name = overview?.student?.name ?? profile?.name ?? "Student";
  const actionNeeded = documents.filter((document) => document.status === "REQUIRED" || document.status === "REJECTED").length;
  const advisorName = overview?.advisor?.name ?? "Your advisor";
  const done = documents.filter((document) => document.status === "APPROVED" || document.status === "PENDING_REVIEW").length;
  return <PortalLayout role="student" name={name} initials={initialsOf(name)} active="Documents" counts={{ Documents: actionNeeded }} applications={overview?.applications} applicationId={overview?.application?.id}>
    <div className="portal-heading"><div><h1>Documents</h1><p>{documents.length ? `${done} of ${documents.length} requested documents done.` : "Upload clear, current files. Your advisor reviews each one."}</p></div></div>
    {overview?.application ? <DocumentList applicationId={overview.application.id} advisorName={advisorName} documents={documents.map((document) => ({ id: document.id, name: document.name, status: document.status, advisorNote: document.advisorNote ?? undefined, canDelete: document.uploadedById === session.userId && (document.status === "PENDING_REVIEW" || document.status === "REJECTED") }))} />
      : <EmptyStateCard icon="documents" title="You have no application yet" description="Start an application first, then upload the documents your advisor asks for." actionHref="/student/applications/new" actionLabel="Start an application" />}
  </PortalLayout>;
}
