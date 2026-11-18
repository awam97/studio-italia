import PortalLayout from "../../components/portal-layout";
import PhaseActions from "../phase-actions";
import { getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function AdvisorStudentsPage() {
  const session = await requireSession("advisor_admin");
  const [workspace, user] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Students" counts={{ Students: workspace.students.length }}><div className="portal-heading"><div><span className="portal-date">STUDENT PIPELINE</span><h1>Assigned students</h1><p>Monitor each application and its current progress.</p></div></div><section className="portal-card"><div className="advisor-table">{workspace.students.map(({ student, application, documents, phases }) => <div className="advisor-row" key={student.id}><div className="avatar small-avatar">{student.name.split(" ").map((part) => part[0]).join("")}</div><div className="advisor-row-main"><strong>{student.name}</strong><small>{student.email}</small></div><span className="journey-progress">{application?.progress ?? 0}%</span><span className="status-pill">{documents.filter((item) => item.status === "PENDING_REVIEW").length ? "Needs review" : "In progress"}</span>{phases.length ? <details className="advisor-phase-panel"><summary>Manage journey</summary><div className="advisor-phase-list">{phases.slice().sort((a, b) => a.order - b.order).map((phase) => <div className="advisor-phase-item" key={phase.id}><span><strong>Phase {phase.order}</strong><small>{phase.name}</small></span><PhaseActions phaseId={phase.id} status={phase.status} /></div>)}</div></details> : null}</div>)}</div></section></PortalLayout>;
}
