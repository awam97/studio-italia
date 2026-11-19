import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import StudentKanban from "../student-kanban";
import StudentSetup from "./student-setup";
import { getAdvisorStudentCandidates, getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function AdvisorStudentsPage() {
  const session = await requireSession("advisor_admin");
  const [workspace, user, studentCandidates] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId), getAdvisorStudentCandidates()]);
  const name = user?.name ?? "Advisor";
  const students = workspace.students.map(({ student, application, documents, phases }) => ({ applicationId: application.id, student, application: { id: application.id, title: application.title, progress: application.progress }, phases: phases.filter((phase) => phase.applicationId === application.id), needsReview: documents.some((document) => document.status === "PENDING_REVIEW") }));
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Students" counts={{ Students: workspace.students.length }}><div className="portal-heading"><div><span className="portal-date">STUDENT PIPELINE</span><h1>Assigned students</h1><p>Move applications through their phases with a simple visual workflow.</p></div></div><StudentSetup candidates={studentCandidates} />{students.length ? <section className="portal-card student-kanban-card"><StudentKanban students={students} /></section> : <EmptyStateCard eyebrow="STUDENT PIPELINE" title="No assigned students yet" description="Students assigned to this advisor will appear here when their applications are created." />}</PortalLayout>;
}
