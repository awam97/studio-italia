import PortalLayout from "../../components/portal-layout";
import DocumentReview from "../document-review";
import { getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function AdvisorDocumentsPage() {
  const session = await requireSession("advisor_admin");
  const [workspace, user] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Documents" counts={{ Documents: workspace.pendingDocuments.length }}><div className="portal-heading"><div><span className="portal-date">ACTION QUEUE</span><h1>Documents to review</h1><p>Review files uploaded by assigned students.</p></div></div><section className="portal-card">{workspace.pendingDocuments.length ? workspace.pendingDocuments.map((document) => <div className="review-row" key={document.id}><div><strong>{document.name}</strong><small>Pending review · {document.mimeType ?? "file"}</small></div><DocumentReview documentId={document.id} /></div>) : <p className="empty-state">Everything is reviewed for now.</p>}</section></PortalLayout>;
}
