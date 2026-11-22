import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import DocumentReview from "../document-review";
import RequestDocumentForm from "./request-document-form";
import { getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function AdvisorDocumentsPage() {
  const session = await requireSession("advisor_admin");
  const [workspace, user] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  const studentOptions = workspace.students.reduce<Array<{ id: string; name: string; applications: { id: string; label: string }[] }>>((items, { student, application }) => { const existing = items.find((item) => item.id === student.id); if (existing) existing.applications.push({ id: application.id, label: application.title }); else items.push({ id: student.id, name: student.name, applications: [{ id: application.id, label: application.title }] }); return items; }, []);
  const requested = workspace.students.flatMap(({ student, documents }) => documents.filter((document) => document.status === "REQUIRED").map((document) => ({ id: document.id, name: document.name, studentName: student.name })));
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Documents" counts={{ Documents: workspace.pendingDocuments.length }}><div className="portal-heading"><div><span className="portal-date">ACTION QUEUE</span><h1>Documents to review</h1><p>Review files uploaded by assigned students and request the ones you still need.</p></div><div className="portal-heading-actions"><RequestDocumentForm students={studentOptions} /></div></div>{requested.length ? <section className="portal-card advisor-form-card"><h2>Waiting for students</h2>{requested.map((document) => <div className="review-row" key={document.id}><div><strong>{document.name}</strong><small>{document.studentName}</small></div><span className="status-pill attention">Requested</span></div>)}</section> : null}{workspace.pendingDocuments.length ? <section className="portal-card">{workspace.pendingDocuments.map((document) => <div className="review-row" key={document.id}><div><strong>{document.name}</strong><small>Pending review · {document.mimeType ?? "file"}</small></div><DocumentReview documentId={document.id} /></div>)}</section> : <EmptyStateCard eyebrow="ACTION QUEUE" title="Nothing to review" description="New student uploads will appear here when they need an advisor decision." />}</PortalLayout>;
}
