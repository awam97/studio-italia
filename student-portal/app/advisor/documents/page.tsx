import PortalLayout from "../../components/portal-layout";
import Icon from "../../components/portal-icon";
import DocumentReview from "../document-review";
import RequestDocumentForm from "./request-document-form";
import { getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function AdvisorDocumentsPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const session = await requireSession("advisor_admin");
  const params = await searchParams;
  const tab = params.tab === "waiting" || params.tab === "approved" ? params.tab : "review";
  const [workspace, user] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  const studentOptions = workspace.students.reduce<Array<{ id: string; name: string; applications: { id: string; label: string }[] }>>((items, { student, application }) => { const existing = items.find((item) => item.id === student.id); if (existing) existing.applications.push({ id: application.id, label: application.title }); else items.push({ id: student.id, name: student.name, applications: [{ id: application.id, label: application.title }] }); return items; }, []);
  const all = workspace.students.flatMap(({ student, application, documents }) => documents.map((document) => ({ ...document, studentName: student.name, studentId: student.id, applicationTitle: application.title })));
  const toReview = all.filter((document) => document.status === "PENDING_REVIEW");
  const waiting = all.filter((document) => document.status === "REQUIRED" || document.status === "REJECTED");
  const approved = all.filter((document) => document.status === "APPROVED");
  const tabs = [["review", "To review", toReview.length], ["waiting", "Waiting on students", waiting.length], ["approved", "Approved", approved.length]] as const;
  const fileType = (mime?: string) => mime === "application/pdf" ? "PDF" : mime?.startsWith("image/") ? mime.replace("image/", "").toUpperCase() : "File";
  const list = tab === "review" ? toReview : tab === "waiting" ? waiting : approved;
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Documents" counts={{ Documents: toReview.length }}>
    <div className="portal-heading"><div><h1>Documents</h1><p>{toReview.length ? `${toReview.length} upload${toReview.length === 1 ? "" : "s"} waiting for your decision.` : "Nothing waiting for review."}</p></div><a className="secondary-button show-mobile" href="#request"><Icon name="plus" size={16} />Request</a></div>
    <nav className="portal-tabs" aria-label="Document lists">{tabs.map(([id, label, count]) => <a className={tab === id ? "active" : ""} aria-current={tab === id ? "page" : undefined} href={`/advisor/documents${id === "review" ? "" : `?tab=${id}`}`} key={id}>{label}<span className="count">{count}</span></a>)}</nav>
    <div className="documents-layout">
      <section className="portal-card checklist-card">
        {list.length ? list.map((document) => <div className={`checklist-row review-row-${tab}`} key={document.id}>
          <span className={`checklist-icon ${tab === "review" ? "chip-blue" : tab === "waiting" ? document.status === "REJECTED" ? "chip-red" : "chip-orange" : "chip-green"}`} aria-hidden="true"><Icon name={tab === "approved" ? "check" : "documents"} size={18} /></span>
          <div className="checklist-text">
            <div className="checklist-title"><strong>{document.name}</strong>{tab === "review" ? <span className="chip chip-grey">{fileType(document.mimeType)}</span> : tab === "waiting" ? <span className={`chip ${document.status === "REJECTED" ? "chip-red" : "chip-orange"}`}>{document.status === "REJECTED" ? "Needs changes" : "Requested"}</span> : <span className="chip chip-green">Approved</span>}</div>
            <small>{document.studentName} · {document.applicationTitle}{document.advisorNote && tab !== "review" ? ` · “${document.advisorNote}”` : ""}</small>
          </div>
          {tab === "review" ? <DocumentReview documentId={document.id} /> : tab === "waiting" ? <a className="secondary-button" href={`/advisor/messages?studentId=${encodeURIComponent(document.studentId)}`}><Icon name="messages" size={16} />Remind</a> : document.storageKey ? <a className="secondary-button" href={`/api/documents/${document.id}/download`} target="_blank" rel="noreferrer"><Icon name="eye" size={16} />Open file</a> : null}
        </div>) : <div className="empty-pattern"><span className="empty-pattern-icon"><Icon name="documents" size={22} /></span><strong>{tab === "review" ? "Nothing to review" : tab === "waiting" ? "No open requests" : "Nothing approved yet"}</strong><p>{tab === "review" ? "New uploads appear here when they need your decision." : tab === "waiting" ? "Requests you send appear here until the student uploads." : "Approved documents are listed here."}</p></div>}
      </section>
      <RequestDocumentForm students={studentOptions} />
    </div>
  </PortalLayout>;
}
