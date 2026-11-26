import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import StudentKanban from "../student-kanban";
import CreateStudentAccount from "./create-student-account";
import { getAdvisorStudentsWithoutApplication, getAdvisorWorkspace, getLocalUser, getStandardPhasePrices } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function AdvisorStudentsPage({ searchParams }: { searchParams: Promise<{ new?: string | string[] }> }) {
  const { new: openNew } = await searchParams;
  const session = await requireSession("advisor_admin");
  const [workspace, user, pendingStudents, prices] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId), getAdvisorStudentsWithoutApplication(session.userId), getStandardPhasePrices().catch(() => [])]);
  const name = user?.name ?? "Advisor";
  const students = workspace.students.map(({ student, application, documents, phases, payments }) => ({ applicationId: application.id, student, application: { id: application.id, title: application.title, progress: application.progress }, phases: phases.filter((phase) => phase.applicationId === application.id), needsReview: documents.some((document) => document.status === "PENDING_REVIEW"), documentsToReview: documents.filter((document) => document.status === "PENDING_REVIEW").length, documentsRequested: documents.filter((document) => document.status === "REQUIRED").length, payments: payments.map((payment) => ({ phaseId: payment.phaseId, status: payment.status })) }));
  const activeStudents = new Set(workspace.students.map((item) => item.student.id)).size;
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Students" counts={{ Students: activeStudents }}>
    <div className="portal-heading"><div><h1>Students</h1><p>{activeStudents} active student{activeStudents === 1 ? "" : "s"}{pendingStudents.length ? ` · ${pendingStudents.length} not started` : ""}. Move applications through their phases.</p></div><CreateStudentAccount autoOpen={openNew === "1"} /></div>
    {students.length || pendingStudents.length ? <StudentKanban students={students} notStarted={pendingStudents.map((student) => ({ id: student.id, name: student.name, email: student.email }))} prices={Object.fromEntries(prices.map((phase) => [phase.order, phase.priceCents]))} /> : <EmptyStateCard icon="students" title="No students yet" description="Create a student account, or wait for students to register and start an application." />}
  </PortalLayout>;
}
