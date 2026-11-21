import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import StudentKanban from "../student-kanban";
import CreateStudentAccount from "./create-student-account";
import { getAdvisorStudentsWithoutApplication, getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import UserAvatar from "../../components/user-avatar";

export default async function AdvisorStudentsPage() {
  const session = await requireSession("advisor_admin");
  const [workspace, user, pendingStudents] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId), getAdvisorStudentsWithoutApplication(session.userId)]);
  const name = user?.name ?? "Advisor";
  const students = workspace.students.map(({ student, application, documents, phases }) => ({ applicationId: application.id, student, application: { id: application.id, title: application.title, progress: application.progress }, phases: phases.filter((phase) => phase.applicationId === application.id), needsReview: documents.some((document) => document.status === "PENDING_REVIEW") }));
  const pendingSection = pendingStudents.length ? <section className="portal-card advisor-form-card"><div className="card-heading"><div><span className="phase-eyebrow">NEW STUDENTS</span><h2>Waiting to start an application</h2></div><span className="status-pill">{pendingStudents.length}</span></div><div className="advisor-pending-list">{pendingStudents.map((student) => <div className="review-row" key={student.id}><div className="review-person"><UserAvatar userId={student.id} name={student.name} hasPhoto={Boolean(student.avatarStorageKey)} /><div><strong>{student.name}</strong><small>{student.email}</small></div></div><span className="status-pill">No application yet</span></div>)}</div></section> : null;
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Students" counts={{ Students: workspace.students.length }}><div className="portal-heading"><div><span className="portal-date">STUDENT PIPELINE</span><h1>Assigned students</h1><p>Move applications through their phases with a simple visual workflow.</p></div><CreateStudentAccount /></div>{students.length ? <section className="portal-card student-kanban-card"><StudentKanban students={students} /></section> : <EmptyStateCard eyebrow="STUDENT PIPELINE" title="No assigned students yet" description="Students appear on this board once they start an application." />}{pendingSection}</PortalLayout>;
}
