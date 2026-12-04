import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import StudentKanban from "../student-kanban";
import CreateStudentAccount from "./create-student-account";
import InfoTip from "../../components/info-tip";
import Icon from "../../components/portal-icon";
import UserAvatar from "../../components/user-avatar";
import { archiveReasonLabel } from "../../../lib/archive-reasons";
import { getAdvisorStudentsWithoutApplication, getAdvisorWorkspace, getLocalUser, getStandardPhasePrices } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";

export default async function AdvisorStudentsPage({ searchParams }: { searchParams: Promise<{ new?: string | string[]; view?: string | string[] }> }) {
  const { new: openNew, view } = await searchParams;
  const showArchived = view === "archived";
  const session = await requireSession("advisor_admin");
  const t = await getTranslator();
  const [workspace, user, pendingStudents, prices] = await Promise.all([getAdvisorWorkspace(session.userId, { includeArchived: true }), getLocalUser(session.userId), getAdvisorStudentsWithoutApplication(session.userId), getStandardPhasePrices().catch(() => [])]);
  const name = user?.name ?? t("Advisor");
  // The board shows active applications; archived ones have their own list (?view=archived).
  const active = workspace.students.filter((item) => !item.application.archivedAt);
  const archived = workspace.students.filter((item) => item.application.archivedAt).sort((left, right) => (right.application.archivedAt ?? "").localeCompare(left.application.archivedAt ?? ""));
  const day = (value: string) => t.date(value, { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Rome" });
  const students = active.map(({ student, application, documents, phases, payments }) => ({ applicationId: application.id, student, application: { id: application.id, title: application.title, progress: application.progress }, phases: phases.filter((phase) => phase.applicationId === application.id), needsReview: documents.some((document) => document.status === "PENDING_REVIEW"), documentsToReview: documents.filter((document) => document.status === "PENDING_REVIEW").length, documentsRequested: documents.filter((document) => document.status === "REQUIRED").length, payments: payments.map((payment) => ({ phaseId: payment.phaseId, status: payment.status })) }));
  const activeStudents = new Set(active.map((item) => item.student.id)).size;
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Students" counts={{ Students: activeStudents }}>
    <div className="portal-heading"><h1>{t("Students")}<span className="heading-count">{t("Active: {count}", { count: activeStudents })}{pendingStudents.length ? ` · ${t("Not started: {count}", { count: pendingStudents.length })}` : ""}</span><InfoTip label={t("How the board works")}><p>{t("Drag a card to another phase, or focus it and use the left and right arrow keys. Earlier phases are completed automatically.")}</p></InfoTip></h1><CreateStudentAccount autoOpen={openNew === "1"} /></div>
    {archived.length || showArchived ? <nav className="portal-tabs students-view-tabs" aria-label={t("Students")}>
      <a href="/advisor/students" className={showArchived ? "" : "active"} aria-current={showArchived ? undefined : "page"}>{t("Active")}<span className="count">{activeStudents}</span></a>
      <a href="/advisor/students?view=archived" className={showArchived ? "active" : ""} aria-current={showArchived ? "page" : undefined}>{t("Archived")}<span className="count">{archived.length}</span></a>
    </nav> : null}
    {showArchived ? archived.length ? <section className="portal-card archived-students">
      <ul>{archived.map(({ student, application }) => {
        const reason = archiveReasonLabel(application.archiveReason);
        return <li key={application.id}>
          <UserAvatar userId={student.id} name={student.name} hasPhoto={Boolean(student.avatarStorageKey)} className="small-avatar" />
          <div>
            <a className="kanban-student-link" href={`/advisor/students/${encodeURIComponent(student.id)}?applicationId=${encodeURIComponent(application.id)}`}><strong>{student.name}</strong></a>
            <small>{[application.university ?? application.title, t("Archived on {date}", { date: day(application.archivedAt!) }), reason ? t.dynamic(reason) : ""].filter(Boolean).join(" · ")}</small>
          </div>
          <a className="secondary-button" href={`/advisor/students/${encodeURIComponent(student.id)}?applicationId=${encodeURIComponent(application.id)}`}>{t("Open profile")}<Icon name="chevronRight" size={16} /></a>
        </li>;
      })}</ul>
    </section> : <EmptyStateCard icon="students" title={t("No archived applications")} description={t("Applications you archive appear here, where you can open, restore or delete them.")} />
    : students.length || pendingStudents.length ? <StudentKanban students={students} notStarted={pendingStudents.map((student) => ({ id: student.id, name: student.name, email: student.email }))} prices={Object.fromEntries(prices.map((phase) => [phase.order, phase.priceCents]))} /> : <EmptyStateCard icon="students" title={t("No students yet")} description={t("Create a student account, or wait for students to register and start an application.")} />}
  </PortalLayout>;
}
