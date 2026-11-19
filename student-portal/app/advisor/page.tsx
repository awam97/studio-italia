import PortalLayout from "../components/portal-layout";
import { getAdvisorWorkspace, getLocalUser } from "../../lib/local-repository";
import { requireSession } from "../../lib/session";

const quickLinks = [
  { label: "Students", href: "/advisor/students", icon: "students" },
  { label: "Phases", href: "/advisor/phases", icon: "phases" },
  { label: "Payments", href: "/advisor/payments", icon: "payments" },
  { label: "Documents", href: "/advisor/documents", icon: "documents" },
  { label: "Appointments", href: "/advisor/appointments", icon: "appointments" },
  { label: "Messages", href: "/advisor/messages", icon: "messages" },
  { label: "Activity", href: "/advisor/activity", icon: "activity" },
] as const;

function QuickAccessIcon({ name }: { name: typeof quickLinks[number]["icon"] }) {
  const paths = {
    students: <><circle cx="8" cy="6" r="2.5" /><path d="M3.5 15v-1.2A4.3 4.3 0 0 1 7.8 9.5h.4a4.3 4.3 0 0 1 4.3 4.3V15" /><path d="M13 5.2a2.5 2.5 0 0 1 0 4.8M14.5 10.8A3.5 3.5 0 0 1 17 14v1" /></>,
    phases: <><path d="m10 2 7 4-7 4-7-4 7-4ZM3 10l7 4 7-4M3 14l7 4 7-4" /></>,
    payments: <><rect x="2.5" y="4" width="15" height="12" rx="2" /><path d="M2.5 8h15M6 12.5h3" /></>,
    documents: <><path d="M5 2.5h7l3 3V17a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1Z" /><path d="M12 2.5V6h3M7 10h6M7 13h6" /></>,
    appointments: <><rect x="2.5" y="4" width="15" height="13" rx="2" /><path d="M6 2v4M14 2v4M2.5 8h15M6 11.5h3" /></>,
    messages: <><path d="M17 13a2 2 0 0 1-2 2H8l-4 3v-3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8Z" /><path d="M6 8h7M6 11h5" /></>,
    activity: <><path d="M2 10h3l2-5 4 10 2-5h5" /></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">{paths[name]}</svg>;
}

export default async function AdvisorPage() {
  const session = await requireSession("advisor_admin");
  const [workspace, user] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  const initials = name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const activeStudentCount = new Set(workspace.students.map((item) => item.student.id)).size;
  const pendingPayments = workspace.students.flatMap((item) => item.payments).filter((payment) => payment.status === "PROCESSING").length;
  return <PortalLayout role="advisor" name={name} initials={initials} active="Overview" counts={{ Students: activeStudentCount, Documents: workspace.pendingDocuments.length }}>
    <div className="portal-heading"><div><span className="portal-date">OPERATIONS OVERVIEW</span><h1>Good morning, {name.split(" ")[0]}</h1><p>Keep each student moving through their Italy study journey.</p></div><span className="status-pill">{activeStudentCount} active student{activeStudentCount === 1 ? "" : "s"}</span></div>
    <div className="advisor-stat-grid"><article className="portal-card advisor-stat"><small>ACTIVE STUDENTS</small><strong>{activeStudentCount}</strong><span>Across assigned applications</span></article><article className="portal-card advisor-stat"><small>DOCUMENTS TO REVIEW</small><strong>{workspace.pendingDocuments.length}</strong><span>Awaiting your decision</span></article><article className="portal-card advisor-stat"><small>UPCOMING CALLS</small><strong>{workspace.upcomingAppointments.length}</strong><span>Booked appointments</span></article><article className="portal-card advisor-stat"><small>PAYMENTS PROCESSING</small><strong>{pendingPayments}</strong><span>Awaiting confirmation</span></article></div>
    <section className="portal-card" aria-label="Quick access"><span className="phase-eyebrow">QUICK ACCESS</span><div className="advisor-quick-links">{quickLinks.map((link) => <a className="advisor-quick-link" href={link.href} key={link.href}><span className="advisor-quick-icon"><QuickAccessIcon name={link.icon} /></span><strong>{link.label}</strong><span className="advisor-quick-arrow" aria-hidden="true">→</span></a>)}</div></section>
  </PortalLayout>;
}
