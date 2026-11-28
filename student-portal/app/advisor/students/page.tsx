import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import StudentKanban from "../student-kanban";
import CreateStudentAccount from "./create-student-account";
import InfoTip from "../../components/info-tip";
import { getAdvisorStudentsWithoutApplication, getAdvisorWorkspace, getLocalUser, getStandardPhasePrices } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";

export default async function AdvisorStudentsPage({ searchParams }: { searchParams: Promise<{ new?: string | string[] }> }) {
  const { new: openNew } = await searchParams;
  const session = await requireSession("advisor_admin");
  const t = await getTranslator();
  const [workspace, user, pendingStudents, prices] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId), getAdvisorStudentsWithoutApplication(session.userId), getStandardPhasePrices().catch(() => [])]);
  const name = user?.name ?? t("Advisor");
  const students = workspace.students.map(({ student, application, documents, phases, payments }) => ({ applicationId: application.id, student, application: { id: application.id, title: application.title, progress: application.progress }, phases: phases.filter((phase) => phase.applicationId === application.id), needsReview: documents.some((document) => document.status === "PENDING_REVIEW"), documentsToReview: documents.filter((document) => document.status === "PENDING_REVIEW").length, documentsRequested: documents.filter((document) => document.status === "REQUIRED").length, payments: payments.map((payment) => ({ phaseId: payment.phaseId, status: payment.status })) }));
  const activeStudents = new Set(workspace.students.map((item) => item.student.id)).size;
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Students" counts={{ Students: activeStudents }}>
    <div className="portal-heading"><h1>{t("Students")}<span className="heading-count">{t("Active: {count}", { count: activeStudents })}{pendingStudents.length ? ` · ${t("Not started: {count}", { count: pendingStudents.length })}` : ""}</span><InfoTip label={t("How the board works")}><p>{t("Drag a card to another phase, or focus it and use the left and right arrow keys. Earlier phases are completed automatically.")}</p></InfoTip></h1><CreateStudentAccount autoOpen={openNew === "1"} /></div>
    {students.length || pendingStudents.length ? <StudentKanban students={students} notStarted={pendingStudents.map((student) => ({ id: student.id, name: student.name, email: student.email }))} prices={Object.fromEntries(prices.map((phase) => [phase.order, phase.priceCents]))} /> : <EmptyStateCard icon="students" title={t("No students yet")} description={t("Create a student account, or wait for students to register and start an application.")} />}
  </PortalLayout>;
}
