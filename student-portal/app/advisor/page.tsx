import PortalLayout from "../components/portal-layout";
import { getAdvisorWorkspace, getLocalUser } from "../../lib/local-repository";
import { requireSession } from "../../lib/session";

export default async function AdvisorPage() {
  const session = await requireSession("advisor_admin");
  const [workspace, user] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  const initials = name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const activeStudentIds = new Set(workspace.students.map((item) => item.student.id));
  const activeStudentCount = activeStudentIds.size;
  const pendingPayments = workspace.students.flatMap((item) => item.payments).filter((payment) => payment.status === "PROCESSING").length;
  return <PortalLayout role="advisor" name={name} initials={initials} active="Overview" counts={{ Students: activeStudentCount, Documents: workspace.pendingDocuments.length }}><div className="portal-heading"><div><span className="portal-date">OPERATIONS OVERVIEW</span><h1>Good morning, {name.split(" ")[0]}</h1><p>Keep each student moving through their Italy study journey.</p></div><span className="status-pill">{activeStudentCount} active student{activeStudentCount === 1 ? "" : "s"}</span></div><div className="advisor-stat-grid"><article className="portal-card advisor-stat"><small>ACTIVE STUDENTS</small><strong>{activeStudentCount}</strong><span>Across assigned applications</span></article><article className="portal-card advisor-stat"><small>DOCUMENTS TO REVIEW</small><strong>{workspace.pendingDocuments.length}</strong><span>Awaiting your decision</span></article><article className="portal-card advisor-stat"><small>UPCOMING CALLS</small><strong>{workspace.upcomingAppointments.length}</strong><span>Booked appointments</span></article><article className="portal-card advisor-stat"><small>PAYMENTS PROCESSING</small><strong>{pendingPayments}</strong><span>Awaiting confirmation</span></article></div><section className="portal-card"><div className="card-heading"><div><span className="phase-eyebrow">QUICK ACCESS</span><h2>Workspace features</h2></div></div><div className="advisor-quick-links"><a className="secondary-button" href="/advisor/students">Students →</a><a className="secondary-button" href="/advisor/documents">Documents →</a><a className="secondary-button" href="/advisor/appointments">Appointments →</a><a className="secondary-button" href="/advisor/activity">Activity →</a></div></section></PortalLayout>;
}
